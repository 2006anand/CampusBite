import { Prisma, type OrderStatus, type PaymentMethod, type PaymentStatus, type UserRole } from "@prisma/client";
import { prisma, runSerializableTransaction } from "@/lib/db/prisma";
import {
  calculateOrderPricing,
  generateOrderNumber,
  roundMoney,
} from "@/lib/utils/format";
import { canTransitionOrderStatus, ORDER_STATUS_META } from "@/lib/utils/order-status";
import { getCanteenSettings } from "@/services/settings.service";
import type { OrderDTO, PaymentSummaryDTO } from "@/types";

export class OrderError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export function serializeOrder(order: {
  id: string;
  orderNumber: string;
  userId: string;
  collegeId: string;
  campusId: string;
  canteenId: string;
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  tax: Prisma.Decimal;
  serviceCharge: Prisma.Decimal;
  totalAmount: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  rejectionReason: string | null;
  pickupTime: string;
  specialInstructions: string | null;
  createdAt: Date;
  updatedAt: Date;
  user?: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
  };
  items: Array<{
    id: string;
    foodItemId: string | null;
    itemName: string;
    unitPrice: Prisma.Decimal;
    quantity: number;
    totalPrice: Prisma.Decimal;
  }>;
  payments?: Array<{
    id: string;
    orderId: string;
    internalRef: string | null;
    provider: string;
    providerOrderId: string;
    providerPaymentId: string | null;
    paymentMethod: string | null;
    amount: Prisma.Decimal;
    currency: string;
    status: string;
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
  }>;
}): OrderDTO {
  const latest = order.payments?.[0];
  const latestPayment: PaymentSummaryDTO | null = latest
    ? {
        id: latest.id,
        orderId: latest.orderId,
        internalRef: latest.internalRef,
        provider: latest.provider,
        providerOrderId: latest.providerOrderId,
        providerPaymentId: latest.providerPaymentId,
        paymentMethod: latest.paymentMethod,
        amount: Number(latest.amount),
        currency: latest.currency,
        status: latest.status,
        signatureVerified: latest.signatureVerified,
        transactionReference: latest.transactionReference,
        failureCode: latest.failureCode,
        failureDescription: latest.failureDescription,
        expiresAt: latest.expiresAt?.toISOString() ?? null,
        paidAt: latest.paidAt?.toISOString() ?? null,
        createdAt: latest.createdAt.toISOString(),
        refunds: latest.refunds?.map((r) => ({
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
      }
    : null;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    collegeId: order.collegeId,
    campusId: order.campusId,
    canteenId: order.canteenId,
    user: order.user,
    subtotal: Number(order.subtotal),
    discount: Number(order.discount),
    tax: Number(order.tax),
    serviceCharge: Number(order.serviceCharge),
    totalAmount: Number(order.totalAmount),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    rejectionReason: order.rejectionReason,
    pickupTime: order.pickupTime,
    specialInstructions: order.specialInstructions,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    items: order.items.map((item) => ({
      id: item.id,
      foodItemId: item.foodItemId,
      itemName: item.itemName,
      unitPrice: Number(item.unitPrice),
      quantity: item.quantity,
      totalPrice: Number(item.totalPrice),
    })),
    latestPayment,
  };
}

/**
 * Creates a new order exclusively from server-persisted cart items and live DB prices.
 * Runs inside a serializable/atomic database transaction.
 */
export async function createOrderFromCart(
  userId: string,
  input: {
    pickupTime: string;
    specialInstructions?: string;
    paymentMethod: PaymentMethod;
  }
): Promise<OrderDTO> {
  const settings = await getCanteenSettings();

  if (!settings.isOpen) {
    throw new OrderError(
      "The canteen is currently closed for new orders. Please check opening hours.",
      400
    );
  }

  if (input.paymentMethod === "CASH" && !settings.allowCashPayment) {
    throw new OrderError(
      "Cash on pickup is currently disabled by the canteen administrator.",
      400
    );
  }

  const order = await runSerializableTransaction(async (tx) => {
    const student = await tx.user.findUnique({
      where: { id: userId },
      select: { id: true, isActive: true, collegeId: true, campusId: true },
    });

    if (!student || !student.isActive) {
      throw new OrderError("Active student membership is required to place an order", 403);
    }

    const cart = await tx.cart.findUnique({
      where: { userId },
      include: {
        items: {
          include: {
            foodItem: {
              include: { category: true },
            },
          },
        },
      },
    });

    if (!cart || cart.items.length === 0) {
      throw new OrderError("Your cart is empty. Add items before checking out.", 400);
    }

    const canteenIds = new Set(cart.items.map((ci) => ci.foodItem.canteenId));
    if (canteenIds.size > 1) {
      throw new OrderError("All items in an order must belong to the same canteen", 400);
    }
    const canteenId = cart.items[0]?.foodItem.canteenId ?? "default";

    const unavailable = cart.items.filter(
      (ci) => !ci.foodItem.isAvailable || !ci.foodItem.category.isActive
    );
    if (unavailable.length > 0) {
      const names = unavailable.map((u) => u.foodItem.name).join(", ");
      throw new OrderError(
        `Some items in your cart are no longer available: ${names}`,
        400
      );
    }

    const orderItemsData = cart.items.map((ci) => {
      const unitPrice = Number(ci.foodItem.price);
      const totalPrice = roundMoney(unitPrice * ci.quantity);
      return {
        foodItemId: ci.foodItemId,
        itemName: ci.foodItem.name,
        unitPrice,
        quantity: ci.quantity,
        totalPrice,
      };
    });

    const subtotal = roundMoney(
      orderItemsData.reduce((sum, item) => sum + item.totalPrice, 0)
    );
    const pricing = calculateOrderPricing(
      subtotal,
      settings.taxRatePercent,
      settings.serviceChargeFlat
    );

    const created = await tx.order.create({
      data: {
        orderNumber: generateOrderNumber(),
        userId,
        collegeId: student.collegeId,
        campusId: student.campusId,
        canteenId,
        subtotal: pricing.subtotal,
        discount: 0,
        tax: pricing.tax,
        serviceCharge: pricing.serviceCharge,
        totalAmount: pricing.totalAmount,
        paymentMethod: input.paymentMethod,
        paymentStatus: "PENDING",
        orderStatus: input.paymentMethod === "RAZORPAY" ? "PAYMENT_PENDING" : "PENDING",
        pickupTime: input.pickupTime,
        specialInstructions: input.specialInstructions || null,
        items: {
          create: orderItemsData,
        },
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    // Clear user's cart after Cash order immediately; for Razorpay also clear cart
    // since order record is persisted and payable from My Orders if abandoned.
    await tx.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    await tx.notification.create({
      data: {
        userId,
        title: `Order ${created.orderNumber} placed`,
        message:
          input.paymentMethod === "CASH"
            ? `Your order for ₹${pricing.totalAmount.toFixed(2)} is pending canteen confirmation. Pay at pickup.`
            : `Order created for ₹${pricing.totalAmount.toFixed(2)}. Complete online payment to confirm.`,
        type: "ORDER_PLACED",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: userId,
        action: "ORDER_CREATED",
        entityType: "Order",
        entityId: created.id,
        metadata: {
          orderNumber: created.orderNumber,
          paymentMethod: input.paymentMethod,
          totalAmount: pricing.totalAmount,
        },
      },
    });

    return created;
  });

  return serializeOrder(order);
}

export async function getOrdersForUser(userId: string): Promise<OrderDTO[]> {
  const orders = await prisma.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { refunds: { orderBy: { createdAt: "desc" } } },
      },
    },
  });
  return orders.map(serializeOrder);
}

export async function getOrderByIdForActor(
  orderId: string,
  actor: { id: string; role: UserRole }
): Promise<OrderDTO> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { refunds: { orderBy: { createdAt: "desc" } } },
      },
    },
  });

  if (!order) {
    throw new OrderError("Order not found", 404);
  }

  if (actor.role === "STUDENT" && order.userId !== actor.id) {
    throw new OrderError("Forbidden: you do not own this order", 403);
  }

  return serializeOrder(order);
}

export async function listAllOrders(filters?: {
  status?: OrderStatus | "ALL";
  search?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}): Promise<{ orders: OrderDTO[]; total: number; page: number; totalPages: number }> {
  const page = Math.max(1, filters?.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters?.limit ?? 30));
  const skip = (page - 1) * limit;

  const where: Prisma.OrderWhereInput = {};
  if (filters?.status && filters.status !== "ALL") {
    where.orderStatus = filters.status;
  }
  if (filters?.search && filters.search.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { orderNumber: { contains: q } },
      { user: { name: { contains: q } } },
      { user: { email: { contains: q } } },
    ];
  }
  if (filters?.dateFrom || filters?.dateTo) {
    where.createdAt = {};
    if (filters.dateFrom) where.createdAt.gte = new Date(filters.dateFrom);
    if (filters.dateTo) {
      const end = new Date(filters.dateTo);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  const [rows, total] = await Promise.all([
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    }),
    prisma.order.count({ where }),
  ]);

  return {
    orders: rows.map(serializeOrder),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function listKitchenOrders(): Promise<OrderDTO[]> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const orders = await prisma.order.findMany({
    where: {
      OR: [
        {
          orderStatus: {
            in: ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP"],
          },
        },
        {
          orderStatus: "COMPLETED",
          updatedAt: { gte: since },
        },
      ],
    },
    orderBy: { createdAt: "asc" },
    include: {
      items: true,
      user: { select: { id: true, name: true, email: true, phone: true } },
    },
  });
  return orders.map(serializeOrder);
}

export async function updateOrderStatus(
  orderId: string,
  actor: { id: string; role: UserRole },
  nextStatus: OrderStatus,
  rejectionReason?: string
): Promise<OrderDTO> {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: true, user: { select: { id: true, name: true, email: true, phone: true } } },
  });

  if (!existing) {
    throw new OrderError("Order not found", 404);
  }

  if (actor.role === "STUDENT" && existing.userId !== actor.id) {
    throw new OrderError("Forbidden: cannot modify another user's order", 403);
  }

  if (!canTransitionOrderStatus(existing.orderStatus, nextStatus, actor.role)) {
    throw new OrderError(
      `Invalid status transition from ${existing.orderStatus} to ${nextStatus} for role ${actor.role}`,
      400
    );
  }

  if (nextStatus === "REJECTED" && (!rejectionReason || !rejectionReason.trim())) {
    throw new OrderError("A rejection reason is required when rejecting an order", 400);
  }

  const shouldMarkCashPaid =
    nextStatus === "COMPLETED" &&
    existing.paymentMethod === "CASH" &&
    existing.paymentStatus === "PENDING";

  const shouldMarkQrPaid =
    actor.role === "ADMIN" &&
    existing.orderStatus === "PAYMENT_PENDING" &&
    nextStatus === "CONFIRMED" &&
    existing.paymentStatus === "PENDING";

  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.update({
      where: { id: orderId },
      data: {
        orderStatus: nextStatus,
        rejectionReason:
          nextStatus === "REJECTED" ? rejectionReason?.trim() ?? null : existing.rejectionReason,
        paymentStatus:
          shouldMarkCashPaid || shouldMarkQrPaid ? "PAID" : existing.paymentStatus,
      },
      include: {
        items: true,
        user: { select: { id: true, name: true, email: true, phone: true } },
      },
    });

    const meta = ORDER_STATUS_META[nextStatus];
    await tx.notification.create({
      data: {
        userId: order.userId,
        title: `Order ${order.orderNumber}: ${meta.label}`,
        message:
          nextStatus === "REJECTED" && rejectionReason
            ? `Your order was rejected: ${rejectionReason}`
            : meta.description,
        type: nextStatus === "READY_FOR_PICKUP" ? "ORDER_READY" : "ORDER_UPDATE",
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action: "ORDER_STATUS_UPDATED",
        entityType: "Order",
        entityId: order.id,
        metadata: {
          from: existing.orderStatus,
          to: nextStatus,
          rejectionReason: rejectionReason || null,
        },
      },
    });

    return order;
  });

  return serializeOrder(updated);
}

export async function deleteOrderByAdmin(
  orderId: string,
  actorId: string
): Promise<{ deleted: true; orderNumber: string }> {
  const existing = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      orderNumber: true,
      orderStatus: true,
      paymentMethod: true,
      totalAmount: true,
    },
  });

  if (!existing) {
    throw new OrderError("Order not found", 404);
  }

  await prisma.$transaction(async (tx) => {
    await tx.auditLog.create({
      data: {
        actorId,
        action: "ORDER_DELETED",
        entityType: "Order",
        entityId: existing.id,
        metadata: {
          orderNumber: existing.orderNumber,
          orderStatus: existing.orderStatus,
          paymentMethod: existing.paymentMethod,
          totalAmount: Number(existing.totalAmount),
        },
      },
    });

    await tx.order.delete({
      where: { id: orderId },
    });
  });

  return { deleted: true, orderNumber: existing.orderNumber };
}
