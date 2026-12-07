import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";

describe("Razorpay Signature & Webhook Verification", () => {
  const secret = "test_secret_123456";

  it("verifies valid Razorpay Checkout HMAC-SHA256 signature", () => {
    const orderId = "order_ABC123";
    const paymentId = "pay_XYZ789";
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(verifyRazorpaySignature(orderId, paymentId, validSig, secret)).toBe(true);
  });

  it("rejects tampered or invalid checkout signatures", () => {
    const orderId = "order_ABC123";
    const paymentId = "pay_XYZ789";
    expect(
      verifyRazorpaySignature(orderId, paymentId, "deadbeef1234", secret)
    ).toBe(false);
    expect(
      verifyRazorpaySignature(orderId, "pay_TAMPERED", "a".repeat(64), secret)
    ).toBe(false);
  });

  it("verifies valid Razorpay webhook signature", () => {
    const webhookSecret = "whsec_campusbite_test";
    const body = JSON.stringify({ event: "payment.captured" });
    const sig = crypto
      .createHmac("sha256", webhookSecret)
      .update(body)
      .digest("hex");

    expect(verifyRazorpayWebhookSignature(body, sig, webhookSecret)).toBe(true);
    expect(verifyRazorpayWebhookSignature(body + " ", sig, webhookSecret)).toBe(
      false
    );
  });
});
