import type { PaymentRecordStatus } from "@prisma/client";

export class PaymentError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 400, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export const PAYMENT_RECORD_TRANSITIONS: Record<
  PaymentRecordStatus,
  PaymentRecordStatus[]
> = {
  CREATED: [
    "PENDING",
    "AUTHORIZED",
    "PAID",
    "CAPTURED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
  ],
  PENDING: [
    "AUTHORIZED",
    "PAID",
    "CAPTURED",
    "FAILED",
    "CANCELLED",
    "EXPIRED",
  ],
  AUTHORIZED: ["PAID", "CAPTURED", "FAILED", "CANCELLED", "EXPIRED"],
  PAID: ["REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED"],
  CAPTURED: ["REFUND_PENDING", "PARTIALLY_REFUNDED", "REFUNDED"],
  FAILED: ["PENDING"], // Retry only initiates a fresh attempt; never jumps directly to PAID
  CANCELLED: ["PENDING"],
  EXPIRED: [], // Expired payment records must not be silently reused
  REFUND_PENDING: ["PARTIALLY_REFUNDED", "REFUNDED", "PAID"],
  PARTIALLY_REFUNDED: ["REFUND_PENDING", "REFUNDED"],
  REFUNDED: [],
};

export function isSuccessfulPaymentStatus(status: PaymentRecordStatus): boolean {
  return (
    status === "PAID" ||
    status === "CAPTURED" ||
    status === "PARTIALLY_REFUNDED" ||
    status === "REFUNDED" ||
    status === "REFUND_PENDING"
  );
}

export function isRefundablePaymentStatus(status: PaymentRecordStatus): boolean {
  return (
    status === "PAID" ||
    status === "CAPTURED" ||
    status === "PARTIALLY_REFUNDED"
  );
}

export function canTransitionPaymentStatus(
  from: PaymentRecordStatus,
  to: PaymentRecordStatus
): boolean {
  if (from === to) return false;
  return (PAYMENT_RECORD_TRANSITIONS[from] ?? []).includes(to);
}

export function assertPaymentTransition(
  from: PaymentRecordStatus,
  to: PaymentRecordStatus
): void {
  if (!canTransitionPaymentStatus(from, to)) {
    throw new PaymentError(
      `Invalid payment state transition from ${from} to ${to}`,
      400,
      "INVALID_PAYMENT_TRANSITION"
    );
  }
}
