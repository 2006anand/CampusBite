import crypto from "node:crypto";
import { Prisma, type PaymentRecordStatus, type UserRole } from "@prisma/client";
import { prisma, runSerializableTransaction } from "@/lib/db/prisma";
import { roundMoney } from "@/lib/utils/format";
import { logEvent } from "@/lib/utils/logger";
import type { PaymentGatewayProvider } from "@/lib/payments/gateway";
import { defaultPaymentGateway } from "@/lib/payments/providers/razorpay.provider";
import {
  assertPaymentTransition,
  isRefundablePaymentStatus,
  isSuccessfulPaymentStatus,
  PaymentError,
} from "@/lib/payments/state-machine";
import type { PaymentSummaryDTO, RefundDTO } from "@/types";

const PAYMENT_EXPIRY_MINUTES = 15;

function generateInternalPaymentRef(): string {
  const now = new Date();
  const datePart = `${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`;
  return `PAY-${datePart}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

export function serializePayment(p: {
  id: string;
  orderId: string;
  internalRef: string | null;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  paymentMethod: string | null;
  amount: Prisma.Decimal;
  currency: string;
  status: PaymentRecordStatus;
  signatureVerified: boolean;
  transactionReference: string | null;
  failureCode: string | null;
  failureDescription: string | null;
  expiresAt: Date | null;
  paidAt: Date | null;
  createdAt: Date;
  refunds?: Array<{
    id: string;
    paymentId: string;
    orderId: string;
    providerRefundId: string | null;
    amount: Prisma.Decimal;
    reason: string;
    status: string;
    initiatedAt: Date;
    processedAt: Date | null;
  }>;
}): PaymentSummaryDTO {
  return {
    id: p.id,
    orderId: p.orderId,
    internalRef: p.internalRef,
    provider: p.provider,
    providerOrderId: p.providerOrderId,
    providerPaymentId: p.providerPaymentId,
    paymentMethod: p.paymentMethod,
    amount: Number(p.amount),
    currency: p.currency,
    status: p.status,
    signatureVerified: p.signatureVerified,
    transactionReference: p.transactionReference,
    failureCode: p.failureCode,
    failureDescription: p.failureDescription,
    expiresAt: p.expiresAt?.toISOString() ?? null,
    paidAt: p.paidAt?.toISOString() ?? null,
    createdAt: p.createdAt.toISOString(),
    refunds: p.refunds?.map((r) => ({
      id: r.id,
      paymentId: r.paymentId,
      orderId: r.orderId,
      providerRefundId: r.providerRefundId,
      amount: Number(r.amount),
      reason: r.reason,
      status: r.status,
      initiatedAt: r.initiatedAt.toISOString(),
      processedAt: r.processedAt?.toISOString() ?? null,
    })),
  };
}

async function notifyKitchenAndAdmins(
  tx: Prisma.TransactionClient,
  title: string,
  message: string,
  type: string
) {
  const staff = await tx.user.findMany({
    where: { role: { in: ["KITCHEN", "ADMIN"] }, isActive: true },
    select: { id: true },
  });
  if (staff.length > 0) {
    await tx.notification.createMany({
      data: staff.map((s) => ({
        userId: s.id,
        title,
        message,
        type,
      })),
    });
  }
}

export async function createGatewayOrderForOrder(
  orderId: string,
  actor: { id: string; role: UserRole },
  gateway: PaymentGatewayProvider = defaultPaymentGateway
) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      payments: { orderBy: { createdAt: "desc" } },
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });

  if (!order) {
    throw new PaymentError("Order not found", 404);
  }

  if (order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this order", 403);
  }

  if (order.paymentStatus === "PAID") {
    throw new PaymentError("This order has already been paid", 400);
  }

  if (order.paymentMethod !== "RAZORPAY") {
    throw new PaymentError("This order is configured for Cash on Pickup", 400);
  }

  if (
    order.orderStatus === "CANCELLED" ||
    order.orderStatus === "REJECTED"
  ) {
    throw new PaymentError(
      "Cannot initiate payment for a cancelled or rejected order",
      400
    );
  }

  if (!gateway.isConfigured()) {
    throw new PaymentError(
      "Razorpay test credentials are not configured. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and NEXT_PUBLIC_RAZORPAY_KEY_ID in .env to enable online UPI/Card checkout, or use Cash on Pickup if enabled by the canteen admin.",
      503,
      "RAZORPAY_NOT_CONFIGURED"
    );
  }

  const now = new Date();
  const serverAmountNumber = Number(order.totalAmount);
  const amountInPaise = Math.round(serverAmountNumber * 100);

  // Expire any stale CREATED/PENDING payments past expiresAt
  for (const p of order.payments) {
    if (
      (p.status === "CREATED" || p.status === "PENDING") &&
      p.expiresAt &&
      p.expiresAt <= now
    ) {
      await prisma.payment.update({
        where: { id: p.id },
        data: { status: "EXPIRED" },
      });
      p.status = "EXPIRED";
    }
  }

  // Reuse active unexpired payment order to avoid duplicate gateway orders
  const activePayment = order.payments.find(
    (p) =>
      (p.status === "CREATED" || p.status === "PENDING") &&
      p.provider === gateway.providerName &&
      (!p.expiresAt || p.expiresAt > now)
  );

  if (activePayment) {
    return {
      paymentId: activePayment.id,
      internalRef: activePayment.internalRef,
      razorpayOrderId: activePayment.providerOrderId,
      amount: amountInPaise,
      currency: activePayment.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
      orderNumber: order.orderNumber,
      expiresAt: activePayment.expiresAt?.toISOString() ?? null,
    };
  }

  const internalRef = generateInternalPaymentRef();
  const expiresAt = new Date(Date.now() + PAYMENT_EXPIRY_MINUTES * 60 * 1000);

  const gwOrder = await gateway.createOrder({
    amountPaise: amountInPaise,
    currency: "INR",
    receipt: order.orderNumber,
    notes: {
      campusbiteOrderId: order.id,
      orderNumber: order.orderNumber,
      internalRef,
      userId: order.userId,
      collegeId: order.collegeId,
      canteenId: order.canteenId,
    },
  });

  const createdPayment = await prisma.payment.create({
    data: {
      orderId: order.id,
      userId: order.userId,
      collegeId: order.collegeId,
      canteenId: order.canteenId,
      internalRef,
      provider: gateway.providerName,
      providerOrderId: gwOrder.providerOrderId,
      amount: serverAmountNumber,
      currency: gwOrder.currency,
      status: "CREATED",
      expiresAt,
    },
  });

  return {
    paymentId: createdPayment.id,
    internalRef: createdPayment.internalRef,
    razorpayOrderId: gwOrder.providerOrderId,
    amount: gwOrder.amountPaise,
    currency: gwOrder.currency,
    keyId: gwOrder.publicKeyId,
    orderNumber: order.orderNumber,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function verifyGatewayPayment(
  input: {
    orderId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  },
  actor: { id: string; role: UserRole },
  gateway: PaymentGatewayProvider = defaultPaymentGateway
) {
  const order = await prisma.order.findUnique({
    where: { id: input.orderId },
    include: { items: true },
  });

  if (!order) {
    throw new PaymentError("Order not found", 404);
  }

  if (order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this order", 403);
  }

  const payment = await prisma.payment.findUnique({
    where: { providerOrderId: input.razorpayOrderId },
  });

  if (!payment || payment.orderId !== order.id) {
    throw new PaymentError(
      "Matching payment record not found for this order",
      404
    );
  }

  // Idempotency guard for replayed verification requests
  if (isSuccessfulPaymentStatus(payment.status) && payment.signatureVerified) {
    return {
      verified: true,
      alreadyProcessed: true,
      paymentId: payment.id,
      providerPaymentId: payment.providerPaymentId,
      transactionReference: payment.transactionReference,
      paymentMethod: payment.paymentMethod,
      orderId: order.id,
      orderNumber: order.orderNumber,
    };
  }

  if (payment.status === "EXPIRED" || (payment.expiresAt && payment.expiresAt <= new Date())) {
    if (payment.status !== "EXPIRED") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: "EXPIRED" },
      });
    }
    throw new PaymentError(
      "Payment session expired. Please initiate a fresh retry.",
      400,
      "PAYMENT_EXPIRED"
    );
  }

  if (payment.status === "FAILED" || payment.status === "CANCELLED") {
    throw new PaymentError(
      "This payment attempt has failed or been cancelled. Please start a fresh payment retry.",
      400,
      "PAYMENT_NOT_RETRYABLE_DIRECTLY"
    );
  }

  const isValidSignature = gateway.verifyCheckoutSignature({
    providerOrderId: input.razorpayOrderId,
    providerPaymentId: input.razorpayPaymentId,
    signature: input.razorpaySignature,
  });

  if (!isValidSignature) {
    await prisma.$transaction(async (tx) => {
      if (payment.status !== "FAILED") {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            providerPaymentId: input.razorpayPaymentId,
            signatureVerified: false,
            failureCode: "SIGNATURE_MISMATCH",
            failureDescription: "HMAC-SHA256 signature verification failed",
          },
        });
      }
      await tx.order.update({
        where: { id: order.id },
        data: { paymentStatus: "FAILED" },
      });
      await tx.notification.create({
        data: {
          userId: order.userId,
          title: `Payment verification failed for ${order.orderNumber}`,
          message:
            "Payment signature verification failed. You can safely retry payment from My Orders.",
          type: "PAYMENT_FAILED",
        },
      });
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "PAYMENT_SIGNATURE_FAILED",
          entityType: "Payment",
          entityId: payment.id,
          metadata: {
            orderId: order.id,
            providerOrderId: input.razorpayOrderId,
          },
        },
      });
    });

    logEvent("warn", "RAZORPAY_SIGNATURE_INVALID", {
      orderId: order.id,
      providerOrderId: input.razorpayOrderId,
    });
    throw new PaymentError("Payment signature verification failed", 400);
  }

  // Fetch authoritative payment metadata from gateway when configured
  let paymentMethod: string | null = "upi";
  let transactionReference: string | null = null;
  const expectedPaise = Math.round(Number(order.totalAmount) * 100);

  if (gateway.isConfigured()) {
    const details = await gateway.fetchPaymentDetails(input.razorpayPaymentId);
    if (details) {
      if (
        details.providerOrderId &&
        details.providerOrderId !== input.razorpayOrderId
      ) {
        throw new PaymentError(
          "Gateway order ID mismatch during authoritative check",
          400
        );
      }
      if (details.amountPaise !== expectedPaise) {
        throw new PaymentError(
          "Gateway payment amount does not match order total",
          400
        );
      }
      if (details.currency !== payment.currency) {
        throw new PaymentError("Currency mismatch during verification", 400);
      }
      if (details.status !== "captured" && details.status !== "authorized") {
        throw new PaymentError(
          `Payment is not captured (gateway status: ${details.status})`,
          400
        );
      }
      paymentMethod = details.method;
      transactionReference = details.transactionReference;
    }
  }

  assertPaymentTransition(payment.status, "PAID");
  const paidAt = new Date();

  const txResult = await runSerializableTransaction(async (tx) => {
    const latestPayment = await tx.payment.findUnique({
      where: { id: payment.id },
    });
    if (
      latestPayment &&
      isSuccessfulPaymentStatus(latestPayment.status) &&
      latestPayment.signatureVerified
    ) {
      return {
        alreadyProcessed: true,
        paymentMethod: latestPayment.paymentMethod,
        transactionReference: latestPayment.transactionReference,
        paidAt: latestPayment.paidAt ?? paidAt,
      };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: {
        providerPaymentId: input.razorpayPaymentId,
        gatewaySignature: input.razorpaySignature,
        paymentMethod,
        transactionReference,
        status: "PAID",
        signatureVerified: true,
        paidAt,
      },
    });

    await tx.order.update({
      where: { id: order.id },
      data: {
        paymentStatus: "PAID",
        orderStatus:
          order.orderStatus === "PAYMENT_PENDING" ||
          order.orderStatus === "PENDING"
            ? "CONFIRMED"
            : order.orderStatus,
      },
    });

    await tx.notification.create({
      data: {
        userId: order.userId,
        title: `Payment confirmed for ${order.orderNumber}`,
        message: `₹${Number(order.totalAmount).toFixed(2)} verified${
          transactionReference ? ` (Ref: ${transactionReference})` : ""
        }. Your order is confirmed for kitchen prep!`,
        type: "PAYMENT_SUCCESS",
      },
    });

    await notifyKitchenAndAdmins(
      tx,
      `New paid order ${order.orderNumber}`,
      `${order.items.map((i) => `${i.quantity}× ${i.itemName}`).join(", ")} — Pickup: ${order.pickupTime}`,
      "NEW_PAID_ORDER"
    );

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "PAYMENT_VERIFIED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          paymentId: payment.id,
          providerOrderId: input.razorpayOrderId,
          providerPaymentId: input.razorpayPaymentId,
          paymentMethod,
          transactionReference,
        },
      },
    });

    return {
      alreadyProcessed: false,
      paymentMethod,
      transactionReference,
      paidAt,
    };
  });

  return {
    verified: true,
    alreadyProcessed: txResult.alreadyProcessed,
    paymentId: payment.id,
    providerPaymentId: input.razorpayPaymentId,
    transactionReference: txResult.transactionReference,
    paymentMethod: txResult.paymentMethod,
    paidAt: txResult.paidAt.toISOString(),
    orderId: order.id,
    orderNumber: order.orderNumber,
  };
}

export async function retryPaymentById(
  paymentId: string,
  actor: { id: string; role: UserRole },
  gateway: PaymentGatewayProvider = defaultPaymentGateway
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: true },
  });

  if (!payment) {
    throw new PaymentError("Payment record not found", 404);
  }

  if (payment.order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this payment", 403);
  }

  if (
    isSuccessfulPaymentStatus(payment.status) ||
    payment.order.paymentStatus === "PAID"
  ) {
    throw new PaymentError("This order has already been paid", 400);
  }

  // Mark prior non-terminal attempt CANCELLED/EXPIRED so a fresh gateway order is created
  if (payment.status === "CREATED" || payment.status === "PENDING") {
    const nextState: PaymentRecordStatus =
      payment.expiresAt && payment.expiresAt <= new Date()
        ? "EXPIRED"
        : "CANCELLED";
    assertPaymentTransition(payment.status, nextState);
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: nextState },
    });
  }

  return createGatewayOrderForOrder(payment.orderId, actor, gateway);
}

export async function markPaymentCancelledOrFailed(
  paymentId: string,
  actor: { id: string; role: UserRole },
  outcome: "CANCELLED" | "FAILED",
  details?: { code?: string; description?: string }
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { order: true },
  });

  if (!payment) {
    throw new PaymentError("Payment record not found", 404);
  }

  if (payment.order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this payment", 403);
  }

  if (isSuccessfulPaymentStatus(payment.status)) {
    return serializePayment(payment);
  }

  if (payment.status === "CREATED" || payment.status === "PENDING") {
    assertPaymentTransition(payment.status, outcome);
    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: outcome,
          failureCode: details?.code ?? null,
          failureDescription: details?.description ?? null,
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: outcome === "FAILED" ? "FAILED" : "CANCELLED",
        },
      });
      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          title:
            outcome === "FAILED"
              ? `Payment failed for ${payment.order.orderNumber}`
              : `Payment cancelled for ${payment.order.orderNumber}`,
          message:
            details?.description ??
            "No amount was confirmed. You can retry payment anytime from My Orders.",
          type: outcome === "FAILED" ? "PAYMENT_FAILED" : "PAYMENT_CANCELLED",
        },
      });
      return p;
    });
    return serializePayment(updated);
  }

  return serializePayment(payment);
}

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        amount?: number;
        currency?: string;
        status?: string;
        method?: string;
        vpa?: string;
        error_code?: string | null;
        error_description?: string | null;
        acquirer_data?: {
          rrn?: string;
          upi_transaction_id?: string;
        };
      };
    };
    refund?: {
      entity?: {
        id: string;
        payment_id: string;
        amount?: number;
        status?: string;
      };
    };
  };
}

export async function processPaymentWebhook(
  rawBody: string,
  signature: string,
  eventIdHeader?: string | null,
  gateway: PaymentGatewayProvider = defaultPaymentGateway
) {
  if (!gateway.verifyWebhookSignature(rawBody, signature)) {
    logEvent("warn", "RAZORPAY_WEBHOOK_INVALID_SIGNATURE");
    throw new PaymentError("Invalid webhook signature", 401);
  }

  let eventData: RazorpayWebhookPayload;
  try {
    eventData = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    throw new PaymentError("Malformed webhook payload", 400);
  }

  const eventId =
    eventIdHeader?.trim() ||
    `sha256:${crypto.createHash("sha256").update(rawBody).digest("hex")}`;

  // Idempotent webhook event storage & duplicate delivery guard
  const existingEvent = await prisma.paymentWebhookEvent.findUnique({
    where: { eventId },
  });
  if (existingEvent && existingEvent.processingStatus !== "FAILED") {
    return { received: true, duplicate: true, eventId };
  }

  const webhookRecord = existingEvent
    ? await prisma.paymentWebhookEvent.update({
        where: { id: existingEvent.id },
        data: { processingStatus: "RECEIVED", failureReason: null },
      })
    : await prisma.paymentWebhookEvent.create({
        data: {
          provider: gateway.providerName,
          eventId,
          eventType: eventData.event ?? "unknown",
          payload: eventData as unknown as object,
          signatureVerified: true,
          processingStatus: "RECEIVED",
        },
      });

  try {
    const result = await handleWebhookEventLogic(eventData);
    await prisma.paymentWebhookEvent.update({
      where: { id: webhookRecord.id },
      data: {
        processingStatus: result.ignored ? "IGNORED" : "PROCESSED",
        processedAt: new Date(),
      },
    });
    return { received: true, eventId, ...result };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Webhook processing failed";
    await prisma.paymentWebhookEvent.update({
      where: { id: webhookRecord.id },
      data: {
        processingStatus: "FAILED",
        failureReason: message,
      },
    });
    throw err;
  }
}

async function handleWebhookEventLogic(eventData: RazorpayWebhookPayload) {
  const event = eventData.event;

  // 1. Refund Webhook Events
  if (
    event === "refund.created" ||
    event === "refund.processed" ||
    event === "refund.failed"
  ) {
    const refundEntity = eventData.payload?.refund?.entity;
    if (!refundEntity?.payment_id || !refundEntity.id) {
      return { ignored: true };
    }

    const payment = await prisma.payment.findUnique({
      where: { providerPaymentId: refundEntity.payment_id },
      include: { order: true, refunds: true },
    });
    if (!payment) {
      return { ignored: true, unmatched: true };
    }

    const refundAmount = roundMoney((refundEntity.amount ?? 0) / 100);
    const nextRefundStatus =
      event === "refund.processed"
        ? "PROCESSED"
        : event === "refund.failed"
        ? "FAILED"
        : "PENDING";

    await prisma.$transaction(async (tx) => {
      const existingRefund = await tx.refund.findUnique({
        where: { providerRefundId: refundEntity.id },
      });

      if (existingRefund) {
        await tx.refund.update({
          where: { id: existingRefund.id },
          data: {
            status: nextRefundStatus,
            processedAt:
              nextRefundStatus === "PROCESSED" ? new Date() : existingRefund.processedAt,
          },
        });
      } else {
        await tx.refund.create({
          data: {
            paymentId: payment.id,
            orderId: payment.orderId,
            providerRefundId: refundEntity.id,
            amount: refundAmount > 0 ? refundAmount : Number(payment.amount),
            reason: "Gateway webhook refund update",
            status: nextRefundStatus,
            processedAt: nextRefundStatus === "PROCESSED" ? new Date() : null,
          },
        });
      }

      const allRefunds = await tx.refund.findMany({
        where: { paymentId: payment.id, status: { not: "FAILED" } },
      });
      const totalRefunded = roundMoney(
        allRefunds.reduce((sum, r) => sum + Number(r.amount), 0)
      );

      let nextPaymentStatus: PaymentRecordStatus = payment.status;
      let nextOrderPayStatus = payment.order.paymentStatus;

      if (event === "refund.failed") {
        nextPaymentStatus =
          totalRefunded > 0 && totalRefunded < Number(payment.amount)
            ? "PARTIALLY_REFUNDED"
            : "PAID";
        nextOrderPayStatus =
          totalRefunded > 0 && totalRefunded < Number(payment.amount)
            ? "PARTIALLY_REFUNDED"
            : "PAID";
      } else if (event === "refund.processed") {
        if (totalRefunded >= Number(payment.amount)) {
          nextPaymentStatus = "REFUNDED";
          nextOrderPayStatus = "REFUNDED";
        } else {
          nextPaymentStatus = "PARTIALLY_REFUNDED";
          nextOrderPayStatus = "PARTIALLY_REFUNDED";
        }
      } else if (event === "refund.created") {
        nextPaymentStatus = "REFUND_PENDING";
        nextOrderPayStatus = "REFUND_PENDING";
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: { status: nextPaymentStatus },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: nextOrderPayStatus },
      });

      if (event === "refund.processed") {
        await tx.notification.create({
          data: {
            userId: payment.order.userId,
            title: `Refund completed for ${payment.order.orderNumber}`,
            message: `₹${(refundAmount > 0 ? refundAmount : Number(payment.amount)).toFixed(2)} refund has been processed to your original UPI/payment source.`,
            type: "REFUND_COMPLETED",
          },
        });
      }
    });

    return { ignored: false };
  }

  // 2. Payment Capture / Failure Webhook Events
  const paymentEntity = eventData.payload?.payment?.entity;
  if (!paymentEntity?.order_id) {
    return { ignored: true };
  }

  const payment = await prisma.payment.findUnique({
    where: { providerOrderId: paymentEntity.order_id },
    include: {
      order: { include: { items: true } },
    },
  });

  if (!payment) {
    return { ignored: true, unmatched: true };
  }

  if (event === "payment.captured" || event === "order.paid") {
    // Out-of-order / duplicate guard: never downgrade refunded or duplicate-confirm paid orders
    if (isSuccessfulPaymentStatus(payment.status)) {
      return { ignored: false, duplicate: true };
    }

    if (payment.status === "EXPIRED") {
      logEvent("warn", "WEBHOOK_PAYMENT_EXPIRED_CAPTURED", {
        paymentId: payment.id,
        orderId: payment.orderId,
      });
    }

    const expectedPaise = Math.round(Number(payment.amount) * 100);
    if (
      typeof paymentEntity.amount === "number" &&
      paymentEntity.amount !== expectedPaise
    ) {
      throw new PaymentError("Payment amount mismatch", 400);
    }

    if (paymentEntity.currency && paymentEntity.currency !== payment.currency) {
      throw new PaymentError("Payment currency mismatch", 400);
    }

    const txRef =
      paymentEntity.acquirer_data?.rrn ??
      paymentEntity.acquirer_data?.upi_transaction_id ??
      paymentEntity.vpa ??
      null;

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: paymentEntity.id,
          paymentMethod: paymentEntity.method ?? payment.paymentMethod ?? "upi",
          transactionReference: txRef ?? payment.transactionReference,
          status: "PAID",
          signatureVerified: true,
          paidAt: payment.paidAt ?? new Date(),
          rawPayload: eventData as unknown as object,
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: "PAID",
          orderStatus:
            payment.order.orderStatus === "PAYMENT_PENDING" ||
            payment.order.orderStatus === "PENDING"
              ? "CONFIRMED"
              : payment.order.orderStatus,
        },
      });

      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          title: `Payment confirmed for ${payment.order.orderNumber}`,
          message: `Your payment was confirmed${
            txRef ? ` (Ref: ${txRef})` : ""
          } and routed to the kitchen!`,
          type: "PAYMENT_SUCCESS",
        },
      });

      await notifyKitchenAndAdmins(
        tx,
        `New paid order ${payment.order.orderNumber}`,
        `${payment.order.items
          .map((i) => `${i.quantity}× ${i.itemName}`)
          .join(", ")} — Pickup: ${payment.order.pickupTime}`,
        "NEW_PAID_ORDER"
      );
    });

    return { ignored: false };
  }

  if (event === "payment.failed") {
    // Out-of-order safety: never downgrade a payment that was already captured/paid/refunded
    if (isSuccessfulPaymentStatus(payment.status)) {
      return { ignored: true };
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: paymentEntity.id,
          paymentMethod: paymentEntity.method ?? payment.paymentMethod,
          status: "FAILED",
          failureCode: paymentEntity.error_code ?? "PAYMENT_FAILED",
          failureDescription:
            paymentEntity.error_description ?? "Payment failed at gateway",
          rawPayload: eventData as unknown as object,
        },
      });
      await tx.order.update({
        where: { id: payment.orderId },
        data: { paymentStatus: "FAILED" },
      });
      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          title: `Payment failed for ${payment.order.orderNumber}`,
          message:
            paymentEntity.error_description ??
            "Your UPI/card payment failed. You can safely retry from My Orders.",
          type: "PAYMENT_FAILED",
        },
      });
    });

    return { ignored: false };
  }

  return { ignored: true };
}

export async function initiateRefundForPayment(
  paymentId: string,
  adminActor: { id: string; role: UserRole },
  input: { amount?: number; reason: string },
  gateway: PaymentGatewayProvider = defaultPaymentGateway
): Promise<{ refund: RefundDTO; payment: PaymentSummaryDTO }> {
  if (adminActor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: only admins can initiate refunds", 403);
  }

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: true,
      refunds: true,
    },
  });

  if (!payment) {
    throw new PaymentError("Payment record not found", 404);
  }

  if (!isRefundablePaymentStatus(payment.status)) {
    throw new PaymentError(
      `Cannot refund payment in ${payment.status} state`,
      400
    );
  }

  if (!payment.providerPaymentId) {
    throw new PaymentError(
      "Cannot issue gateway refund without a captured provider payment ID",
      400
    );
  }

  const alreadyRefunded = roundMoney(
    payment.refunds
      .filter((r) => r.status !== "FAILED")
      .reduce((sum, r) => sum + Number(r.amount), 0)
  );
  const totalAmount = Number(payment.amount);
  const refundableBalance = roundMoney(totalAmount - alreadyRefunded);

  if (refundableBalance <= 0) {
    throw new PaymentError(
      "This payment has already been fully refunded",
      400
    );
  }

  const refundAmount =
    input.amount !== undefined ? roundMoney(input.amount) : refundableBalance;

  if (refundAmount <= 0 || refundAmount > refundableBalance) {
    throw new PaymentError(
      `Invalid refund amount. Maximum refundable balance is ₹${refundableBalance.toFixed(2)}`,
      400
    );
  }

  if (!gateway.isConfigured()) {
    throw new PaymentError(
      "Razorpay credentials must be configured to process refunds",
      503,
      "RAZORPAY_NOT_CONFIGURED"
    );
  }

  const refundResult = await gateway.createRefund({
    providerPaymentId: payment.providerPaymentId,
    amountPaise: Math.round(refundAmount * 100),
    notes: {
      campusbiteOrderId: payment.orderId,
      orderNumber: payment.order.orderNumber,
      reason: input.reason,
    },
  });

  const isFullRefund = roundMoney(alreadyRefunded + refundAmount) >= totalAmount;
  const nextPaymentStatus: PaymentRecordStatus =
    refundResult.status === "PROCESSED"
      ? isFullRefund
        ? "REFUNDED"
        : "PARTIALLY_REFUNDED"
      : "REFUND_PENDING";

  assertPaymentTransition(payment.status, nextPaymentStatus);

  const { createdRefund, updatedPayment } = await runSerializableTransaction(
    async (tx) => {
      const createdRefund = await tx.refund.create({
        data: {
          paymentId: payment.id,
          orderId: payment.orderId,
          providerRefundId: refundResult.providerRefundId,
          amount: refundAmount,
          reason: input.reason,
          status: refundResult.status,
          initiatedById: adminActor.id,
          processedAt:
            refundResult.status === "PROCESSED" ? new Date() : null,
        },
      });

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: nextPaymentStatus },
        include: { refunds: { orderBy: { createdAt: "desc" } } },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus:
            nextPaymentStatus === "REFUNDED"
              ? "REFUNDED"
              : nextPaymentStatus === "PARTIALLY_REFUNDED"
              ? "PARTIALLY_REFUNDED"
              : "REFUND_PENDING",
        },
      });

      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          title:
            refundResult.status === "PROCESSED"
              ? `Refund completed for ${payment.order.orderNumber}`
              : `Refund initiated for ${payment.order.orderNumber}`,
          message: `₹${refundAmount.toFixed(2)} refund (${input.reason}) has been ${
            refundResult.status === "PROCESSED" ? "completed" : "initiated"
          }.`,
          type:
            refundResult.status === "PROCESSED"
              ? "REFUND_COMPLETED"
              : "REFUND_INITIATED",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: adminActor.id,
          action: "REFUND_INITIATED",
          entityType: "Refund",
          entityId: createdRefund.id,
          metadata: {
            paymentId: payment.id,
            orderId: payment.orderId,
            amount: refundAmount,
            reason: input.reason,
            providerRefundId: refundResult.providerRefundId,
          },
        },
      });

      return { createdRefund, updatedPayment };
    }
  );

  return {
    refund: {
      id: createdRefund.id,
      paymentId: createdRefund.paymentId,
      orderId: createdRefund.orderId,
      providerRefundId: createdRefund.providerRefundId,
      amount: Number(createdRefund.amount),
      reason: createdRefund.reason,
      status: createdRefund.status,
      initiatedAt: createdRefund.initiatedAt.toISOString(),
      processedAt: createdRefund.processedAt?.toISOString() ?? null,
    },
    payment: serializePayment(updatedPayment),
  };
}

export async function getPaymentByIdForActor(
  paymentId: string,
  actor: { id: string; role: UserRole }
): Promise<PaymentSummaryDTO> {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: { select: { userId: true } },
      refunds: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!payment) {
    throw new PaymentError("Payment not found", 404);
  }

  if (payment.order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this payment", 403);
  }

  return serializePayment(payment);
}

export async function getPaymentsForOrderForActor(
  orderId: string,
  actor: { id: string; role: UserRole }
): Promise<PaymentSummaryDTO[]> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      payments: {
        orderBy: { createdAt: "desc" },
        include: { refunds: { orderBy: { createdAt: "desc" } } },
      },
    },
  });

  if (!order) {
    throw new PaymentError("Order not found", 404);
  }

  if (order.userId !== actor.id && actor.role !== "ADMIN") {
    throw new PaymentError("Forbidden: you do not own this order", 403);
  }

  return order.payments.map(serializePayment);
}
