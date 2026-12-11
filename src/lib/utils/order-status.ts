import type { OrderStatus, UserRole } from "@prisma/client";

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "COMPLETED",
];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; color: string; badgeBg: string }
> = {
  PAYMENT_PENDING: {
    label: "Payment Pending",
    description: "Awaiting verified online UPI/card payment before kitchen routing",
    color: "text-amber-700",
    badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
  },
  PENDING: {
    label: "Pending",
    description: "Order received and awaiting canteen confirmation",
    color: "text-amber-700",
    badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
  },
  CONFIRMED: {
    label: "Confirmed",
    description: "Order confirmed and queued for the kitchen",
    color: "text-blue-700",
    badgeBg: "bg-blue-50 text-blue-800 border-blue-200",
  },
  PREPARING: {
    label: "Preparing",
    description: "Freshly cooking in the CampusBite kitchen",
    color: "text-orange-700",
    badgeBg: "bg-orange-50 text-orange-800 border-orange-200",
  },
  READY_FOR_PICKUP: {
    label: "Ready for Pickup",
    description: "Hot and packed — collect at the pickup counter",
    color: "text-emerald-700",
    badgeBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  COMPLETED: {
    label: "Completed",
    description: "Order picked up and completed",
    color: "text-green-700",
    badgeBg: "bg-green-50 text-green-800 border-green-200",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "Order was cancelled",
    color: "text-neutral-600",
    badgeBg: "bg-neutral-100 text-neutral-700 border-neutral-200",
  },
  REJECTED: {
    label: "Rejected",
    description: "Order was declined by the canteen",
    color: "text-red-700",
    badgeBg: "bg-red-50 text-red-800 border-red-200",
  },
};

export const VALID_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PAYMENT_PENDING: ["CONFIRMED", "CANCELLED", "REJECTED"],
  PENDING: ["CONFIRMED", "PREPARING", "CANCELLED", "REJECTED"],
  CONFIRMED: ["PREPARING", "READY_FOR_PICKUP", "CANCELLED", "REJECTED"],
  PREPARING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
  REJECTED: [],
};

/**
 * Validates whether a user with `role` can transition an order from `from` to `to`.
 * Students can only cancel their own PENDING or PAYMENT_PENDING orders.
 * Kitchen staff cannot confirm unpaid PAYMENT_PENDING orders.
 */
export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
  role: UserRole
): boolean {
  if (from === to) return false;
  const allowedTargets = VALID_STATUS_TRANSITIONS[from] ?? [];
  if (!allowedTargets.includes(to)) return false;

  if (role === "STUDENT") {
    return (
      (from === "PENDING" || from === "PAYMENT_PENDING") && to === "CANCELLED"
    );
  }

  if (role === "KITCHEN") {
    if (from === "PAYMENT_PENDING") return false;
    return (
      to === "CONFIRMED" ||
      to === "PREPARING" ||
      to === "READY_FOR_PICKUP" ||
      to === "COMPLETED"
    );
  }

  if (role === "ADMIN") {
    return true;
  }

  return false;
}
