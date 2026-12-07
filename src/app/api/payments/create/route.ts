import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import {
  getRazorpayClient,
  isRazorpayConfigured,
} from "@/lib/payments/razorpay";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

const createPaymentBodySchema = z.object({
  orderId: z.string().min(1, "Order ID is required"),
});

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pay-create:${user.id}:${ip}`, 15, 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many payment attempts. Please wait.", 429);
    }

    const body = await request.json();
    const parsed = createPaymentBodySchema.parse(body);

    const order = await prisma.order.findUnique({
      where: { id: parsed.orderId },
      include: { payments: true },
    });

    if (!order) {
      return apiError("Order not found", 404);
    }

    if (order.userId !== user.id && user.role !== "ADMIN") {
      return apiError("Forbidden: you do not own this order", 403);
    }

    if (order.paymentStatus === "PAID") {
      return apiError("This order has already been paid", 400);
    }

    if (order.paymentMethod !== "RAZORPAY") {
      return apiError("This order is configured for Cash on Pickup", 400);
    }

    if (
      order.orderStatus === "CANCELLED" ||
      order.orderStatus === "REJECTED"
    ) {
      return apiError("Cannot initiate payment for a cancelled or rejected order", 400);
    }

    if (!isRazorpayConfigured()) {
      return NextResponseJsonSetupRequired();
    }

    // Reuse existing CREATED Razorpay order to prevent duplicate payment orders
    const existingPending = order.payments.find(
      (p) => p.status === "CREATED" && p.provider === "RAZORPAY"
    );

    const serverAmountNumber = Number(order.totalAmount);
    const amountInPaise = Math.round(serverAmountNumber * 100);

    if (existingPending) {
      return apiSuccess({
        razorpayOrderId: existingPending.providerOrderId,
        amount: amountInPaise,
        currency: "INR",
        keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
        orderNumber: order.orderNumber,
      });
    }

    const razorpay = getRazorpayClient();
    const rpOrder = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt: order.orderNumber,
      notes: {
        campusbiteOrderId: order.id,
        orderNumber: order.orderNumber,
        userId: user.id,
      },
    });

    await prisma.payment.create({
      data: {
        orderId: order.id,
        provider: "RAZORPAY",
        providerOrderId: rpOrder.id,
        amount: serverAmountNumber,
        status: "CREATED",
      },
    });

    return apiSuccess({
      razorpayOrderId: rpOrder.id,
      amount: amountInPaise,
      currency: "INR",
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

function NextResponseJsonSetupRequired() {
  return apiError(
    "Razorpay test credentials are not configured. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and NEXT_PUBLIC_RAZORPAY_KEY_ID in .env to enable online UPI/Card checkout, or use Cash on Pickup if enabled by the canteen admin.",
    503,
    { code: "RAZORPAY_NOT_CONFIGURED" }
  );
}
