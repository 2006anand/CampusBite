import { describe, expect, it } from "vitest";
import { canTransitionOrderStatus } from "@/lib/utils/order-status";

describe("Order Status State Machine & RBAC", () => {
  it("allows student to cancel only PENDING orders", () => {
    expect(canTransitionOrderStatus("PENDING", "CANCELLED", "STUDENT")).toBe(true);
    expect(canTransitionOrderStatus("CONFIRMED", "CANCELLED", "STUDENT")).toBe(false);
    expect(canTransitionOrderStatus("PREPARING", "CANCELLED", "STUDENT")).toBe(false);
    expect(canTransitionOrderStatus("PENDING", "CONFIRMED", "STUDENT")).toBe(false);
    expect(canTransitionOrderStatus("PENDING", "COMPLETED", "STUDENT")).toBe(false);
  });

  it("allows kitchen staff to progress preparation statuses only", () => {
    expect(canTransitionOrderStatus("PENDING", "PREPARING", "KITCHEN")).toBe(true);
    expect(canTransitionOrderStatus("CONFIRMED", "PREPARING", "KITCHEN")).toBe(true);
    expect(canTransitionOrderStatus("PREPARING", "READY_FOR_PICKUP", "KITCHEN")).toBe(true);
    expect(canTransitionOrderStatus("READY_FOR_PICKUP", "COMPLETED", "KITCHEN")).toBe(true);
    expect(canTransitionOrderStatus("PENDING", "REJECTED", "KITCHEN")).toBe(false);
    expect(canTransitionOrderStatus("PREPARING", "CANCELLED", "KITCHEN")).toBe(false);
  });

  it("allows admin to confirm, prepare, complete, or reject active orders", () => {
    expect(canTransitionOrderStatus("PENDING", "CONFIRMED", "ADMIN")).toBe(true);
    expect(canTransitionOrderStatus("PENDING", "REJECTED", "ADMIN")).toBe(true);
    expect(canTransitionOrderStatus("CONFIRMED", "CANCELLED", "ADMIN")).toBe(true);
  });

  it("prevents transitions out of terminal states", () => {
    expect(canTransitionOrderStatus("COMPLETED", "PREPARING", "ADMIN")).toBe(false);
    expect(canTransitionOrderStatus("CANCELLED", "CONFIRMED", "ADMIN")).toBe(false);
    expect(canTransitionOrderStatus("REJECTED", "CONFIRMED", "ADMIN")).toBe(false);
  });
});
