import crypto from "node:crypto";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function formatCurrency(amount: number | string): string {
  const num = typeof amount === "string" ? Number.parseFloat(amount) : amount;
  if (!Number.isFinite(num)) return "₹0.00";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateTime(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function formatTimeOnly(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export interface PricingBreakdown {
  subtotal: number;
  tax: number;
  serviceCharge: number;
  totalAmount: number;
}

/**
 * Computes server-authoritative order pricing breakdown from item subtotal
 * and canteen tax/service charge settings.
 */
export function calculateOrderPricing(
  subtotal: number,
  taxRatePercent: number,
  serviceChargeFlat: number
): PricingBreakdown {
  const cleanSubtotal = roundMoney(Math.max(0, subtotal));
  if (cleanSubtotal <= 0) {
    return { subtotal: 0, tax: 0, serviceCharge: 0, totalAmount: 0 };
  }
  const tax = roundMoney((cleanSubtotal * Math.max(0, taxRatePercent)) / 100);
  const serviceCharge = roundMoney(Math.max(0, serviceChargeFlat));
  const totalAmount = roundMoney(cleanSubtotal + tax + serviceCharge);
  return {
    subtotal: cleanSubtotal,
    tax,
    serviceCharge,
    totalAmount,
  };
}

export function generateOrderNumber(): string {
  const now = new Date();
  const datePart = `${String(now.getMonth() + 1).padStart(2, "0")}${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CB-${datePart}-${randomPart}`;
}
