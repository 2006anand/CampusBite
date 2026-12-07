import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { verifyPaymentSchema } from "@/lib/validations/schemas";
import { verifyRazorpaySignature } from "@/lib/payments/razorpay";
import { logEvent } from "@/lib/utils/logger";

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = verifyPaymentSchema.parse(body);

    const order = await prisma.order.findUnique({
      where: { id: parsed.orderId },
    });

    if (!order) {
      return apiError("Order not found", 404);
    }

    if (order.userId !== user.id && user.role !== "ADMIN") {
      return apiError("Forbidden: you do not own this order", 403);
    }

    const payment = await prisma.payment.findUnique({
      where: { providerOrderId: parsed.razorpayOrderId },
    });

    if (!payment || payment.orderId !== order.id) {
      return apiError("Matching payment record not found for this order", 404);
    }

    // Idempotency guard: if already captured & verified, return cleanly
    if (payment.status === "CAPTURED" && payment.signatureVerified) {
      return apiSuccess({
        verified: true,
        alreadyProcessed: true,
        orderId: order.id,
        orderNumber: order.orderNumber,
      });
    }

    const isValidSignature = verifyRazorpaySignature(
      parsed.razorpayOrderId,
      parsed.razorpayPaymentId,
      parsed.razorpaySignature
    );

    if (!isValidSignature) {
      await prisma.$transaction([
        prisma.payment.update({
          where: { id: payment.id },
          data: {
            status: "FAILED",
            providerPaymentId: parsed.razorpayPaymentId,
            signatureVerified: false,
          },
        }),
        prisma.order.update({
          where: { id: order.id },
          data: { paymentStatus: "FAILED" },
        }),
      ]);
      logEvent("warn", "RAZORPAY_SIGNATURE_INVALID", {
        orderId: order.id,
        providerOrderId: parsed.razorpayOrderId,
      });
      return apiError("Payment signature verification failed", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          providerPaymentId: parsed.razorpayPaymentId,
          status: "CAPTURED",
          signatureVerified: true,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          orderStatus: order.orderStatus === "PENDING" ? "CONFIRMED" : order.orderStatus,
        },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          title: `Payment confirmed for ${order.orderNumber}`,
          message: `₹${Number(order.totalAmount).toFixed(2)} received via Razorpay. Your order is sent to the kitchen!`,
          type: "PAYMENT_SUCCESS",
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "PAYMENT_VERIFIED",
          entityType: "Order",
          entityId: order.id,
          metadata: {
            providerOrderId: parsed.razorpayOrderId,
            providerPaymentId: parsed.razorpayPaymentId,
          },
        },
      });
    });

    return apiSuccess({
      verified: true,
      orderId: order.id,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
