import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { getCanteenSettings } from "@/services/settings.service";
import { serializeOrder } from "@/services/order.service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const settings = await getCanteenSettings();

    if (!settings.allowCashPayment) {
      return apiError(
        "Cash on Pickup is currently disabled by the canteen admin",
        400
      );
    }

    const existing = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    if (!existing) {
      return apiError("Order not found", 404);
    }

    if (existing.userId !== user.id && user.role !== "ADMIN") {
      return apiError("Forbidden: you do not own this order", 403);
    }

    if (existing.paymentStatus === "PAID") {
      return apiError("Order is already paid", 400);
    }

    if (
      existing.orderStatus !== "PENDING" &&
      existing.orderStatus !== "PAYMENT_PENDING"
    ) {
      return apiError(
        "Only pending orders can be switched to Cash on Pickup",
        400
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id },
        data: {
          paymentMethod: "CASH",
          paymentStatus: "PENDING",
          orderStatus: "PENDING",
        },
        include: {
          items: true,
          user: { select: { id: true, name: true, email: true, phone: true } },
        },
      });

      await tx.notification.create({
        data: {
          userId: order.userId,
          title: `Order ${order.orderNumber} switched to Cash`,
          message: `Pay ₹${Number(order.totalAmount).toFixed(2)} in cash when picking up your order.`,
          type: "ORDER_UPDATE",
        },
      });

      return order;
    });

    return apiSuccess({ order: serializeOrder(updated) });
  } catch (err) {
    return handleApiError(err);
  }
}
