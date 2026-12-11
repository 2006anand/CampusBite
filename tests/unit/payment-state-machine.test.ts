import { describe, expect, it } from "vitest";
import {
  assertPaymentTransition,
  canTransitionPaymentStatus,
  isRefundablePaymentStatus,
  isSuccessfulPaymentStatus,
  PaymentError,
} from "@/lib/payments/state-machine";
import { canTransitionOrderStatus } from "@/lib/utils/order-status";

describe("Payment Status State Machine & Rules", () => {
  it("allows valid payment lifecycle transitions", () => {
    expect(canTransitionPaymentStatus("CREATED", "PAID")).toBe(true);
    expect(canTransitionPaymentStatus("CREATED", "FAILED")).toBe(true);
    expect(canTransitionPaymentStatus("CREATED", "EXPIRED")).toBe(true);
    expect(canTransitionPaymentStatus("FAILED", "PENDING")).toBe(true);
    expect(canTransitionPaymentStatus("PAID", "PARTIALLY_REFUNDED")).toBe(true);
    expect(canTransitionPaymentStatus("PARTIALLY_REFUNDED", "REFUNDED")).toBe(true);
  });

  it("blocks direct FAILED -> PAID, EXPIRED reuse, and terminal REFUNDED transitions", () => {
    expect(canTransitionPaymentStatus("FAILED", "PAID")).toBe(false);
    expect(canTransitionPaymentStatus("FAILED", "CAPTURED")).toBe(false);
    expect(canTransitionPaymentStatus("EXPIRED", "PAID")).toBe(false);
    expect(canTransitionPaymentStatus("EXPIRED", "PENDING")).toBe(false);
    expect(canTransitionPaymentStatus("REFUNDED", "PAID")).toBe(false);
    expect(canTransitionPaymentStatus("REFUNDED", "PENDING")).toBe(false);
    expect(canTransitionPaymentStatus("CREATED", "REFUNDED")).toBe(false);

    expect(() => assertPaymentTransition("FAILED", "PAID")).toThrow(PaymentError);
    expect(() => assertPaymentTransition("REFUNDED", "PAID")).toThrow(PaymentError);
  });

  it("classifies successful and refundable statuses accurately", () => {
    expect(isSuccessfulPaymentStatus("PAID")).toBe(true);
    expect(isSuccessfulPaymentStatus("CAPTURED")).toBe(true);
    expect(isSuccessfulPaymentStatus("FAILED")).toBe(false);
    expect(isSuccessfulPaymentStatus("EXPIRED")).toBe(false);

    expect(isRefundablePaymentStatus("PAID")).toBe(true);
    expect(isRefundablePaymentStatus("PARTIALLY_REFUNDED")).toBe(true);
    expect(isRefundablePaymentStatus("REFUNDED")).toBe(false);
    expect(isRefundablePaymentStatus("FAILED")).toBe(false);
  });

  it("prevents kitchen staff from confirming unpaid PAYMENT_PENDING orders", () => {
    expect(
      canTransitionOrderStatus("PAYMENT_PENDING", "CONFIRMED", "KITCHEN")
    ).toBe(false);
    expect(
      canTransitionOrderStatus("PAYMENT_PENDING", "CANCELLED", "STUDENT")
    ).toBe(true);
  });
});
