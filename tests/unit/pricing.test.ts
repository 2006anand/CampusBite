import { describe, expect, it } from "vitest";
import {
  calculateOrderPricing,
  formatCurrency,
  roundMoney,
  slugify,
} from "@/lib/utils/format";

describe("Pricing & Currency Utilities", () => {
  it("rounds monetary values accurately to 2 decimal places", () => {
    expect(roundMoney(10.005)).toBe(10.01);
    expect(roundMoney(85.334)).toBe(85.33);
  });

  it("calculates subtotal, tax, service charge, and total accurately", () => {
    const res = calculateOrderPricing(200, 5, 5);
    expect(res).toEqual({
      subtotal: 200,
      tax: 10,
      serviceCharge: 5,
      totalAmount: 215,
    });
  });

  it("returns zero breakdown when subtotal is 0 or negative", () => {
    expect(calculateOrderPricing(0, 5, 5)).toEqual({
      subtotal: 0,
      tax: 0,
      serviceCharge: 0,
      totalAmount: 0,
    });
    expect(calculateOrderPricing(-50, 5, 5)).toEqual({
      subtotal: 0,
      tax: 0,
      serviceCharge: 0,
      totalAmount: 0,
    });
  });

  it("handles fractional tax rates properly", () => {
    const res = calculateOrderPricing(85, 5, 5);
    expect(res.tax).toBe(4.25);
    expect(res.totalAmount).toBe(94.25);
  });

  it("formats INR currency strings", () => {
    expect(formatCurrency(185)).toContain("185.00");
  });

  it("slugifies category names cleanly", () => {
    expect(slugify("South Indian & Meals!")).toBe("south-indian-meals");
  });
});
