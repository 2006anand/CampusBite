import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/session";
import { addToUserCart } from "@/services/cart.service";
import { createOrderFromCart, listKitchenOrders } from "@/services/order.service";
import {
  createGatewayOrderForOrder,
  getPaymentByIdForActor,
  getPaymentsForOrderForActor,
  initiateRefundForPayment,
  markPaymentCancelledOrFailed,
  processPaymentWebhook,
  retryPaymentById,
  verifyGatewayPayment,
} from "@/services/payment.service";
import type { PaymentGatewayProvider } from "@/lib/payments/gateway";

function createMockGateway(overrides?: {
  amountPaiseOverride?: number;
  currencyOverride?: string;
  statusOverride?: string;
}): PaymentGatewayProvider {
  const secret = "test_rzp_secret_12345";
  const webhookSecret = "test_whsec_12345";
  let orderCounter = 0;
  let refundCounter = 0;

  return {
    providerName: "RAZORPAY",
    isConfigured: () => true,
    async createOrder(input) {
      orderCounter += 1;
      return {
        providerOrderId: `order_mock_${Date.now()}_${orderCounter}`,
        amountPaise: input.amountPaise,
        currency: input.currency,
        publicKeyId: "rzp_test_mock_key",
      };
    },
    verifyCheckoutSignature({ providerOrderId, providerPaymentId, signature }) {
      const expected = crypto
        .createHmac("sha256", secret)
        .update(`${providerOrderId}|${providerPaymentId}`)
        .digest("hex");
      return signature === expected;
    },
    async fetchPaymentDetails(providerPaymentId) {
      return {
        providerPaymentId,
        providerOrderId: "",
        amountPaise: overrides?.amountPaiseOverride ?? 0,
        currency: overrides?.currencyOverride ?? "INR",
        status: overrides?.statusOverride ?? "captured",
        method: "upi",
        transactionReference: "UTR411223344556",
        failureCode: null,
        failureDescription: null,
      };
    },
    verifyWebhookSignature(rawBody, signature) {
      const expected = crypto
        .createHmac("sha256", webhookSecret)
        .update(rawBody)
        .digest("hex");
      return signature === expected;
    },
    async createRefund(input) {
      refundCounter += 1;
      return {
        providerRefundId: `rfnd_mock_${Date.now()}_${refundCounter}`,
        amountPaise: input.amountPaise,
        status: "PROCESSED",
      };
    },
  };
}

function signCheckout(orderId: string, paymentId: string) {
  return crypto
    .createHmac("sha256", "test_rzp_secret_12345")
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

function signWebhook(rawBody: string) {
  return crypto
    .createHmac("sha256", "test_whsec_12345")
    .update(rawBody)
    .digest("hex");
}

describe("UPI Payment System Integration Tests", () => {
  let studentAId = "";
  let studentBId = "";
  let adminId = "";
  let foodId = "";
  const createdOrderIds: string[] = [];
  const createdWebhookIds: string[] = [];

  beforeAll(async () => {
    if (!process.env.DATABASE_URL?.startsWith("mysql://")) {
      throw new Error(
        "DATABASE_URL must be configured as a mysql:// connection string for payment integration tests"
      );
    }

    const admin = await prisma.user.findUnique({
      where: { email: "admin@campusbite.edu" },
    });
    if (!admin) throw new Error("Seeded admin missing");
    adminId = admin.id;

    const food = await prisma.foodItem.findFirst({
      where: { isAvailable: true },
    });
    if (!food) throw new Error("Seeded food item missing");
    foodId = food.id;

    const passHash = await hashPassword("PayTest@123");
    const sA = await prisma.user.create({
      data: {
        name: "UPI Student A",
        email: `upi-a-${Date.now()}@campusbite.edu`,
        passwordHash: passHash,
        role: "STUDENT",
      },
    });
    const sB = await prisma.user.create({
      data: {
        name: "UPI Student B",
        email: `upi-b-${Date.now()}@campusbite.edu`,
        passwordHash: passHash,
        role: "STUDENT",
      },
    });
    studentAId = sA.id;
    studentBId = sB.id;
  });

  afterAll(async () => {
    if (createdWebhookIds.length > 0) {
      await prisma.paymentWebhookEvent.deleteMany({
        where: { eventId: { in: createdWebhookIds } },
      });
    }
    if (createdOrderIds.length > 0) {
      await prisma.order.deleteMany({
        where: { id: { in: createdOrderIds } },
      });
    }
    await prisma.user.deleteMany({
      where: { id: { in: [studentAId, studentBId].filter(Boolean) } },
    });
    await prisma.$disconnect();
  });

  it("keeps unpaid PAYMENT_PENDING orders out of kitchen, verifies UPI payment, and handles partial/full refunds", async () => {
    await addToUserCart(studentAId, foodId, 1);
    const order = await createOrderFromCart(studentAId, {
      pickupTime: "ASAP (10–15 mins)",
      paymentMethod: "RAZORPAY",
    });
    createdOrderIds.push(order.id);
    expect(order.orderStatus).toBe("PAYMENT_PENDING");
    expect(order.paymentStatus).toBe("PENDING");

    // Unpaid online order must NOT reach kitchen
    const kitchenBefore = await listKitchenOrders();
    expect(kitchenBefore.some((o) => o.id === order.id)).toBe(false);

    const expectedPaise = Math.round(order.totalAmount * 100);
    const gateway = createMockGateway({ amountPaiseOverride: expectedPaise });

    // Create gateway order
    const gwOrder = await createGatewayOrderForOrder(
      order.id,
      { id: studentAId, role: "STUDENT" },
      gateway
    );
    expect(gwOrder.amount).toBe(expectedPaise);
    expect(gwOrder.internalRef).toMatch(/^PAY-/);

    // Calling create again reuses active gateway order (no duplicate gateway orders)
    const gwOrderReuse = await createGatewayOrderForOrder(
      order.id,
      { id: studentAId, role: "STUDENT" },
      gateway
    );
    expect(gwOrderReuse.razorpayOrderId).toBe(gwOrder.razorpayOrderId);

    // IDOR: Student B cannot verify or read Student A's payment
    await expect(
      getPaymentByIdForActor(gwOrder.paymentId, { id: studentBId, role: "STUDENT" })
    ).rejects.toThrow("Forbidden");
    await expect(
      getPaymentsForOrderForActor(order.id, { id: studentBId, role: "STUDENT" })
    ).rejects.toThrow("Forbidden");

    // Verify valid payment
    const rpPayId = `pay_mock_upi_${Date.now()}`;
    const verified = await verifyGatewayPayment(
      {
        orderId: order.id,
        razorpayOrderId: gwOrder.razorpayOrderId,
        razorpayPaymentId: rpPayId,
        razorpaySignature: signCheckout(gwOrder.razorpayOrderId, rpPayId),
      },
      { id: studentAId, role: "STUDENT" },
      gateway
    );
    expect(verified.verified).toBe(true);
    expect(verified.transactionReference).toBe("UTR411223344556");

    // Now confirmed paid order reaches kitchen
    const kitchenAfter = await listKitchenOrders();
    expect(kitchenAfter.some((o) => o.id === order.id)).toBe(true);

    // Replayed verification request is idempotent
    const replayed = await verifyGatewayPayment(
      {
        orderId: order.id,
        razorpayOrderId: gwOrder.razorpayOrderId,
        razorpayPaymentId: rpPayId,
        razorpaySignature: signCheckout(gwOrder.razorpayOrderId, rpPayId),
      },
      { id: studentAId, role: "STUDENT" },
      gateway
    );
    expect(replayed.alreadyProcessed).toBe(true);

    // Out-of-order payment.failed webhook cannot downgrade already PAID payment
    const outOfOrderEventId = `evt_ooo_${Date.now()}`;
    createdWebhookIds.push(outOfOrderEventId);
    const oooBody = JSON.stringify({
      event: "payment.failed",
      payload: {
        payment: {
          entity: {
            id: rpPayId,
            order_id: gwOrder.razorpayOrderId,
          },
        },
      },
    });
    await processPaymentWebhook(
      oooBody,
      signWebhook(oooBody),
      outOfOrderEventId,
      gateway
    );
    const paymentStillPaid = await getPaymentByIdForActor(gwOrder.paymentId, {
      id: studentAId,
      role: "STUDENT",
    });
    expect(paymentStillPaid.status).toBe("PAID");

    // Student cannot initiate refund
    await expect(
      initiateRefundForPayment(
        gwOrder.paymentId,
        { id: studentAId, role: "STUDENT" },
        { reason: "Self refund attempt" },
        gateway
      )
    ).rejects.toThrow("Forbidden");

    // Admin issues partial refund (₹20), then remaining balance, blocking over-refund
    const partial = await initiateRefundForPayment(
      gwOrder.paymentId,
      { id: adminId, role: "ADMIN" },
      { amount: 20, reason: "Item missing" },
      gateway
    );
    expect(partial.payment.status).toBe("PARTIALLY_REFUNDED");

    await expect(
      initiateRefundForPayment(
        gwOrder.paymentId,
        { id: adminId, role: "ADMIN" },
        { amount: order.totalAmount, reason: "Over-refund attempt" },
        gateway
      )
    ).rejects.toThrow("Maximum refundable balance");

    const fullRemaining = await initiateRefundForPayment(
      gwOrder.paymentId,
      { id: adminId, role: "ADMIN" },
      { reason: "Remaining refund" },
      gateway
    );
    expect(fullRemaining.payment.status).toBe("REFUNDED");

    // Duplicate refund after full refund is blocked
    await expect(
      initiateRefundForPayment(
        gwOrder.paymentId,
        { id: adminId, role: "ADMIN" },
        { reason: "Duplicate refund" },
        gateway
      )
    ).rejects.toThrow("Cannot refund payment in REFUNDED state");
  });

  it("blocks invalid signatures, expired payments, and processes webhooks idempotently", async () => {
    await addToUserCart(studentBId, foodId, 1);
    const order = await createOrderFromCart(studentBId, {
      pickupTime: "ASAP (10–15 mins)",
      paymentMethod: "RAZORPAY",
    });
    createdOrderIds.push(order.id);

    const expectedPaise = Math.round(order.totalAmount * 100);
    const gateway = createMockGateway({ amountPaiseOverride: expectedPaise });
    const gwOrder = await createGatewayOrderForOrder(
      order.id,
      { id: studentBId, role: "STUDENT" },
      gateway
    );

    // Invalid signature fails & marks payment FAILED
    await expect(
      verifyGatewayPayment(
        {
          orderId: order.id,
          razorpayOrderId: gwOrder.razorpayOrderId,
          razorpayPaymentId: "pay_forged",
          razorpaySignature: "bad_sig_000",
        },
        { id: studentBId, role: "STUDENT" },
        gateway
      )
    ).rejects.toThrow("signature verification failed");

    // Failed payment cannot directly verify even with valid signature
    await expect(
      verifyGatewayPayment(
        {
          orderId: order.id,
          razorpayOrderId: gwOrder.razorpayOrderId,
          razorpayPaymentId: "pay_forged",
          razorpaySignature: signCheckout(gwOrder.razorpayOrderId, "pay_forged"),
        },
        { id: studentBId, role: "STUDENT" },
        gateway
      )
    ).rejects.toThrow("retry");

    // Safe retry creates a fresh gateway order
    const retryOrder = await retryPaymentById(
      gwOrder.paymentId,
      { id: studentBId, role: "STUDENT" },
      gateway
    );
    expect(retryOrder.razorpayOrderId).not.toBe(gwOrder.razorpayOrderId);

    // Cancel & retry again
    await markPaymentCancelledOrFailed(
      retryOrder.paymentId,
      { id: studentBId, role: "STUDENT" },
      "CANCELLED",
      { description: "User dismissed checkout" }
    );
    const retryAfterCancel = await retryPaymentById(
      retryOrder.paymentId,
      { id: studentBId, role: "STUDENT" },
      gateway
    );

    // Force-expire and ensure expired payment cannot be verified
    await prisma.payment.update({
      where: { id: retryAfterCancel.paymentId },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });
    const expPayId = `pay_exp_${Date.now()}`;
    await expect(
      verifyGatewayPayment(
        {
          orderId: order.id,
          razorpayOrderId: retryAfterCancel.razorpayOrderId,
          razorpayPaymentId: expPayId,
          razorpaySignature: signCheckout(retryAfterCancel.razorpayOrderId, expPayId),
        },
        { id: studentBId, role: "STUDENT" },
        gateway
      )
    ).rejects.toThrow("expired");

    // Retry creates fresh valid attempt, then webhook captures & confirms order idempotently
    const freshAttempt = await retryPaymentById(
      retryAfterCancel.paymentId,
      { id: studentBId, role: "STUDENT" },
      gateway
    );

    const whEventId = `evt_cap_${Date.now()}`;
    createdWebhookIds.push(whEventId);
    const whBody = JSON.stringify({
      event: "payment.captured",
      payload: {
        payment: {
          entity: {
            id: `pay_wh_${Date.now()}`,
            order_id: freshAttempt.razorpayOrderId,
            amount: expectedPaise,
            currency: "INR",
            method: "upi",
            acquirer_data: { rrn: "UTR9988776655" },
          },
        },
      },
    });

    // Reject invalid webhook signature
    await expect(
      processPaymentWebhook(whBody, "wrong_sig", whEventId, gateway)
    ).rejects.toThrow("Invalid webhook signature");

    // Process valid webhook
    const whRes1 = await processPaymentWebhook(
      whBody,
      signWebhook(whBody),
      whEventId,
      gateway
    );
    expect(whRes1.received).toBe(true);

    // Duplicate webhook with same eventId is idempotent
    const whRes2 = await processPaymentWebhook(
      whBody,
      signWebhook(whBody),
      whEventId,
      gateway
    );
    expect(whRes2.duplicate).toBe(true);

    const confirmedOrder = await prisma.order.findUnique({
      where: { id: order.id },
    });
    expect(confirmedOrder?.paymentStatus).toBe("PAID");
    expect(confirmedOrder?.orderStatus).toBe("CONFIRMED");
  });
});
