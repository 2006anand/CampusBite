import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess } from "@/lib/auth/api-helpers";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { logEvent } from "@/lib/utils/logger";

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        amount: number;
        status: string;
        error_description?: string;
      };
    };
  };
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    logEvent("warn", "RAZORPAY_WEBHOOK_INVALID_SIGNATURE");
    return apiError("Invalid webhook signature", 401);
  }

  let eventData: RazorpayWebhookPayload;
  try {
    eventData = JSON.parse(rawBody) as RazorpayWebhookPayload;
  } catch {
    return apiError("Malformed webhook payload", 400);
  }

  const paymentEntity = eventData.payload?.payment?.entity;
  if (!paymentEntity?.order_id) {
    return apiSuccess({ received: true, ignored: true });
  }

  const payment = await prisma.payment.findUnique({
    where: { providerOrderId: paymentEntity.order_id },
    include: { order: true },
  });

  if (!payment) {
    return apiSuccess({ received: true, unmatched: true });
  }

  if (
    eventData.event === "payment.captured" ||
    eventData.event === "order.paid"
  ) {
    // Idempotency: skip if already captured
    if (payment.status === "CAPTURED") {
      return apiSuccess({ received: true, duplicate: true });
    }

    // Verify captured amount matches expected server order amount in paise
    const expectedPaise = Math.round(Number(payment.amount) * 100);
    if (
      typeof paymentEntity.amount === "number" &&
      paymentEntity.amount !== expectedPaise
    ) {
      logEvent("warn", "RAZORPAY_WEBHOOK_AMOUNT_MISMATCH", {
        orderId: payment.orderId,
        expectedPaise,
        receivedPaise: paymentEntity.amount,
      });
      return apiError("Payment amount mismatch", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: paymentEntity.id,
          status: "CAPTURED",
          signatureVerified: true,
          rawPayload: eventData as unknown as object,
        },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          paymentStatus: "PAID",
          orderStatus:
            payment.order.orderStatus === "PENDING"
              ? "CONFIRMED"
              : payment.order.orderStatus,
        },
      });

      await tx.notification.create({
        data: {
          userId: payment.order.userId,
          title: `Payment confirmed for ${payment.order.orderNumber}`,
          message: "Your online payment was confirmed and sent to the kitchen.",
          type: "PAYMENT_SUCCESS",
        },
      });
    });
  } else if (eventData.event === "payment.failed") {
    if (payment.status !== "CAPTURED") {
      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: {
            providerPaymentId: paymentEntity.id,
            status: "FAILED",
            rawPayload: eventData as unknown as object,
          },
        }),
        prisma.order.update({
          where: { id: payment.orderId },
          data: { paymentStatus: "FAILED" },
        }),
      ]);
    }
  }

  return apiSuccess({ received: true });
}
