"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Banknote,
  Clock,
  ShoppingBag,
  AlertTriangle,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Loader2,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { formatCurrency } from "@/lib/utils/format";
import { initiateRazorpayPayment } from "@/lib/payments/razorpay-client";
import { Button } from "@/components/ui/Button";
import { VegIndicator } from "@/components/ui/Badge";

type PaymentOutcomeState =
  | { kind: "none" }
  | { kind: "processing"; orderNumber: string }
  | {
      kind: "success";
      orderId: string;
      orderNumber: string;
      totalAmount: number;
      providerPaymentId?: string;
      transactionReference?: string | null;
      paymentMethod?: string | null;
      estimatedPrepMins: number;
    }
  | {
      kind: "failed" | "cancelled";
      orderId: string;
      orderNumber: string;
      totalAmount: number;
      paymentId?: string;
      message: string;
      allowCashFallback: boolean;
    };

export function CheckoutClient() {
  const router = useRouter();
  const { user, cart, cartLoading, refreshCart, showToast } = useApp();
  const [selectedPickupTime, setSelectedPickupTime] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<
    "RAZORPAY" | "CASH" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [switchingToCash, setSwitchingToCash] = useState(false);
  const [redirectingToOrder, setRedirectingToOrder] = useState(false);
  const [paymentOutcome, setPaymentOutcome] = useState<PaymentOutcomeState>({
    kind: "none",
  });
  const [pendingOrder, setPendingOrder] = useState<{
    id: string;
    orderNumber: string;
    totalAmount: number;
    allowCashFallback: boolean;
  } | null>(null);
  const [razorpaySetupWarning, setRazorpaySetupWarning] = useState<string | null>(
    null
  );

  const pickupTime = selectedPickupTime || cart?.pickupSlots?.[0] || "";
  const defaultMethod: "RAZORPAY" | "CASH" =
    cart && !cart.razorpayConfigured && cart.allowCashPayment
      ? "CASH"
      : "RAZORPAY";
  const paymentMethod: "RAZORPAY" | "CASH" =
    selectedPaymentMethod === "CASH" && cart && !cart.allowCashPayment
      ? "RAZORPAY"
      : selectedPaymentMethod ?? defaultMethod;

  if (cartLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-sm text-[#777777]">
        Loading checkout summary...
      </div>
    );
  }

  if (redirectingToOrder) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#16A34A] mx-auto flex items-center justify-center">
          <CheckCircle2 className="w-7 h-7" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#171717]">
          Order Confirmed!
        </h1>
        <p className="text-sm text-[#777777] flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          Redirecting you to live order tracking...
        </p>
      </div>
    );
  }

  if (paymentOutcome.kind === "processing") {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#FFF3BF] text-[#171717] mx-auto flex items-center justify-center">
          <Loader2 className="w-7 h-7 animate-spin" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#171717]">
          Processing UPI / Online Payment
        </h1>
        <p className="text-sm text-[#777777]">
          Completing secure payment verification for order{" "}
          <strong>{paymentOutcome.orderNumber}</strong>...
        </p>
      </div>
    );
  }

  if (paymentOutcome.kind === "success") {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-[#ECECE6] p-7 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-[#16A34A]" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
                Payment Verified & Order Confirmed
              </span>
              <h1 className="text-2xl font-extrabold text-[#171717] mt-0.5">
                Order {paymentOutcome.orderNumber}
              </h1>
              <p className="text-sm text-[#555555] mt-1">
                Bengal College Of Engineering And Technology, Durgapur • Sent to
                Kitchen
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] p-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-[#777777]">Amount Paid</span>
              <span className="font-extrabold text-[#171717]">
                {formatCurrency(paymentOutcome.totalAmount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#777777]">Payment Method</span>
              <span className="font-semibold uppercase text-[#171717]">
                {paymentOutcome.paymentMethod || "UPI / Online"}
              </span>
            </div>
            {paymentOutcome.providerPaymentId && (
              <div className="flex justify-between">
                <span className="text-[#777777]">Payment ID</span>
                <span className="font-mono text-xs font-semibold text-[#171717]">
                  {paymentOutcome.providerPaymentId}
                </span>
              </div>
            )}
            {paymentOutcome.transactionReference && (
              <div className="flex justify-between">
                <span className="text-[#777777]">UPI Ref / UTR</span>
                <span className="font-mono text-xs font-semibold text-[#171717]">
                  {paymentOutcome.transactionReference}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#777777]">Estimated Prep Time</span>
              <span className="font-semibold text-[#171717]">
                ~{paymentOutcome.estimatedPrepMins} mins
              </span>
            </div>
          </div>

          <Link
            href={`/student/dashboard?tab=orders&order=${paymentOutcome.orderId}`}
            className="block"
          >
            <Button size="lg" className="w-full">
              Track Order Live
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  if (paymentOutcome.kind === "failed" || paymentOutcome.kind === "cancelled") {
    const handleRetryNow = async () => {
      setSubmitting(true);
      setPaymentOutcome({
        kind: "processing",
        orderNumber: paymentOutcome.orderNumber,
      });
      await initiateRazorpayPayment({
        orderId: paymentOutcome.orderId,
        orderNumber: paymentOutcome.orderNumber,
        retryPaymentId: paymentOutcome.paymentId,
        prefill: {
          name: user?.name ?? "",
          email: user?.email ?? "",
          contact: user?.phone ?? "",
        },
        onComplete: (result) => {
          setSubmitting(false);
          if (result.status === "verified") {
            showToast(
              `Payment verified! Order ${paymentOutcome.orderNumber} confirmed.`,
              "success"
            );
            setPaymentOutcome({
              kind: "success",
              orderId: paymentOutcome.orderId,
              orderNumber: paymentOutcome.orderNumber,
              totalAmount: paymentOutcome.totalAmount,
              providerPaymentId: result.providerPaymentId,
              transactionReference: result.transactionReference,
              paymentMethod: result.paymentMethod,
              estimatedPrepMins: 12,
            });
            return;
          }
          setPaymentOutcome({
            kind: result.status === "dismissed" ? "cancelled" : "failed",
            orderId: paymentOutcome.orderId,
            orderNumber: paymentOutcome.orderNumber,
            totalAmount: paymentOutcome.totalAmount,
            paymentId: result.paymentId ?? paymentOutcome.paymentId,
            message:
              result.message ||
              (result.status === "dismissed"
                ? "Checkout window was closed before completing payment."
                : "Payment could not be completed."),
            allowCashFallback: paymentOutcome.allowCashFallback,
          });
        },
      });
    };

    const handleSwitchCash = async () => {
      setSwitchingToCash(true);
      try {
        const res = await fetch(
          `/api/orders/${paymentOutcome.orderId}/switch-to-cash`,
          { method: "PATCH" }
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast(json.error || "Could not switch to Cash on Pickup", "error");
          return;
        }
        showToast(
          `Order ${paymentOutcome.orderNumber} switched to Cash on Pickup!`,
          "success"
        );
        setRedirectingToOrder(true);
        router.push(
          `/student/dashboard?tab=orders&order=${paymentOutcome.orderId}`
        );
      } finally {
        setSwitchingToCash(false);
      }
    };

    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white rounded-3xl border border-[#ECECE6] p-7 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6 text-[#DC2626]" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#DC2626]">
                {paymentOutcome.kind === "cancelled"
                  ? "Payment Cancelled"
                  : "Payment Failed"}
              </span>
              <h1 className="text-2xl font-extrabold text-[#171717] mt-0.5">
                Order {paymentOutcome.orderNumber} Awaiting Payment
              </h1>
              <p className="text-sm text-[#555555] mt-1">
                {paymentOutcome.message}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] text-xs text-[#555555]">
            Your order has not been sent to the kitchen yet, and no duplicate
            order was created. You can safely retry UPI/Card payment below.
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <Button
              variant="primary"
              size="lg"
              className="flex-1"
              loading={submitting}
              onClick={() => void handleRetryNow()}
            >
              <RotateCcw className="w-4 h-4" />
              Retry Payment
            </Button>
            {paymentOutcome.allowCashFallback && (
              <Button
                variant="secondary"
                size="lg"
                className="flex-1"
                loading={switchingToCash}
                onClick={() => void handleSwitchCash()}
              >
                <Banknote className="w-4 h-4" />
                Pay Cash at Pickup
              </Button>
            )}
          </div>
          <Link
            href={`/student/dashboard?tab=orders&order=${paymentOutcome.orderId}`}
            className="block text-center text-sm font-semibold text-[#555555] hover:text-[#171717]"
          >
            View in My Orders →
          </Link>
        </div>
      </div>
    );
  }

  if (pendingOrder && razorpaySetupWarning) {
    const handleSwitchToCash = async () => {
      setSwitchingToCash(true);
      try {
        const res = await fetch(
          `/api/orders/${pendingOrder.id}/switch-to-cash`,
          { method: "PATCH" }
        );
        const json = await res.json();
        if (!res.ok || !json.success) {
          showToast(json.error || "Could not switch to Cash on Pickup", "error");
          return;
        }
        showToast(
          `Order ${pendingOrder.orderNumber} switched to Cash on Pickup!`,
          "success"
        );
        setRedirectingToOrder(true);
        router.push(
          `/student/dashboard?tab=orders&order=${pendingOrder.id}`
        );
      } finally {
        setSwitchingToCash(false);
      }
    };

    return (
      <div className="max-w-2xl mx-auto px-4 py-14 space-y-6">
        <div className="bg-white rounded-3xl border border-[#ECECE6] p-7 sm:p-8 space-y-5 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#777777]">
                Order {pendingOrder.orderNumber} Saved
              </span>
              <h1 className="text-2xl font-extrabold text-[#171717] mt-0.5">
                Online Payment Setup Required
              </h1>
              <p className="text-sm text-[#555555] mt-1">
                Total payable:{" "}
                <strong className="text-[#171717]">
                  {formatCurrency(pendingOrder.totalAmount)}
                </strong>
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-sm text-amber-900 space-y-2">
            <p>{razorpaySetupWarning}</p>
            <p className="text-xs font-mono text-amber-800">
              Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and
              NEXT_PUBLIC_RAZORPAY_KEY_ID in .env to enable Razorpay Checkout.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            {pendingOrder.allowCashFallback && (
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                loading={switchingToCash}
                onClick={() => void handleSwitchToCash()}
              >
                <Banknote className="w-4 h-4" />
                Switch to Cash on Pickup
              </Button>
            )}
            <Link
              href={`/student/dashboard?tab=orders&order=${pendingOrder.id}`}
              className="flex-1"
            >
              <Button variant="dark" size="lg" className="w-full">
                View Order in My Orders
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#FFF3BF] mx-auto flex items-center justify-center">
          <ShoppingBag className="w-7 h-7 text-[#171717]" />
        </div>
        <h1 className="text-2xl font-extrabold text-[#171717]">
          Your cart is empty
        </h1>
        <p className="text-sm text-[#777777]">
          Add delicious meals from the campus menu before proceeding to checkout.
        </p>
        <Link href="/menu" className="inline-block">
          <Button size="lg">Browse Menu</Button>
        </Link>
      </div>
    );
  }

  const hasUnavailable = cart.items.some((i) => !i.foodItem.isAvailable);
  const maxPrepTime = Math.max(
    10,
    ...cart.items.map((i) => i.foodItem.preparationTime || 10)
  );

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setRazorpaySetupWarning(null);

    if (!cart.isCanteenOpen) {
      showToast("Canteen is currently closed for new orders", "error");
      return;
    }

    if (hasUnavailable) {
      showToast(
        "Remove unavailable items from your cart before checking out",
        "error"
      );
      return;
    }

    setSubmitting(true);
    try {
      const orderRes = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pickupTime,
          specialInstructions,
          paymentMethod,
        }),
      });
      const orderJson = await orderRes.json();

      if (!orderRes.ok || !orderJson.success) {
        showToast(orderJson.error || "Failed to place order", "error");
        setSubmitting(false);
        return;
      }

      const createdOrder = orderJson.data.order;
      const allowCashFallback = cart.allowCashPayment;

      if (paymentMethod === "CASH") {
        setRedirectingToOrder(true);
        await refreshCart();
        showToast(
          `Order ${createdOrder.orderNumber} placed! Pay at pickup.`,
          "success"
        );
        router.push(`/student/dashboard?tab=orders&order=${createdOrder.id}`);
        return;
      }

      setPendingOrder({
        id: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        totalAmount: createdOrder.totalAmount,
        allowCashFallback,
      });
      setPaymentOutcome({
        kind: "processing",
        orderNumber: createdOrder.orderNumber,
      });
      await refreshCart();

      await initiateRazorpayPayment({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        prefill: {
          name: user?.name ?? "",
          email: user?.email ?? "",
          contact: user?.phone ?? "",
        },
        onComplete: (result) => {
          setSubmitting(false);
          if (result.status === "not_configured") {
            setPaymentOutcome({ kind: "none" });
            setRazorpaySetupWarning(
              `Your order ${createdOrder.orderNumber} was saved in Payment Pending state, but Razorpay test credentials are not configured in this environment.`
            );
            return;
          }
          if (result.status === "verified") {
            showToast(
              `Payment verified! Order ${createdOrder.orderNumber} confirmed.`,
              "success"
            );
            setPaymentOutcome({
              kind: "success",
              orderId: createdOrder.id,
              orderNumber: createdOrder.orderNumber,
              totalAmount: createdOrder.totalAmount,
              providerPaymentId: result.providerPaymentId,
              transactionReference: result.transactionReference,
              paymentMethod: result.paymentMethod,
              estimatedPrepMins: maxPrepTime,
            });
            return;
          }
          setPaymentOutcome({
            kind: result.status === "dismissed" ? "cancelled" : "failed",
            orderId: createdOrder.id,
            orderNumber: createdOrder.orderNumber,
            totalAmount: createdOrder.totalAmount,
            paymentId: result.paymentId,
            message:
              result.message ||
              (result.status === "dismissed"
                ? "Checkout window was closed before payment completed."
                : "Payment failed at gateway."),
            allowCashFallback,
          });
        },
      });
    } catch {
      setPaymentOutcome({ kind: "none" });
      showToast("Unexpected error during checkout", "error");
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/menu"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#171717] mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Menu
      </Link>

      <h1 className="text-3xl font-extrabold text-[#171717] mb-8">Checkout</h1>

      {!cart.isCanteenOpen && (
        <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex items-center gap-3 text-sm text-[#DC2626]">
          <AlertTriangle className="w-5 h-5 shrink-0" />
          <span>
            The canteen is currently closed for new orders. Please check back
            during operating hours.
          </span>
        </div>
      )}

      <form
        onSubmit={handleConfirmOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-6">
          {/* Student Details */}
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-3">
            <h2 className="font-bold text-base text-[#171717]">
              Student Pickup Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-2xl bg-[#FAFAF7]">
                <p className="text-xs text-[#777777]">Name</p>
                <p className="font-semibold text-[#171717]">{user?.name}</p>
              </div>
              <div className="p-3.5 rounded-2xl bg-[#FAFAF7]">
                <p className="text-xs text-[#777777]">Email</p>
                <p className="font-semibold text-[#171717] truncate">
                  {user?.email}
                </p>
              </div>
            </div>
          </div>

          {/* Pickup Time Selection */}
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#171717]" />
              <h2 className="font-bold text-base text-[#171717]">
                Select Pickup Time Slot
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {cart.pickupSlots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSelectedPickupTime(slot)}
                  className={`px-4 py-3 rounded-2xl border text-left text-sm font-semibold transition cursor-pointer ${
                    pickupTime === slot
                      ? "bg-[#FFF3BF] border-[#FFD43B] text-[#171717]"
                      : "bg-[#FAFAF7] border-[#ECECE6] text-[#555555] hover:border-[#d5d5ca]"
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* Special Instructions */}
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-3">
            <label
              htmlFor="special-instructions"
              className="block font-bold text-base text-[#171717]"
            >
              Special Kitchen Instructions (Optional)
            </label>
            <textarea
              id="special-instructions"
              rows={3}
              maxLength={300}
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="E.g. Make dosa extra crispy, less spicy, pack chutney separately..."
              className="w-full rounded-2xl border border-[#E5E5DC] p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
            />
          </div>

          {/* Payment Method */}
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-4">
            <h2 className="font-bold text-base text-[#171717]">
              Payment Method
            </h2>
            <div className="space-y-3">
              <label
                className={`flex items-start gap-3.5 p-4 rounded-2xl border cursor-pointer transition ${
                  paymentMethod === "RAZORPAY"
                    ? "bg-[#FFF3BF]/60 border-[#FFD43B]"
                    : "bg-[#FAFAF7] border-[#ECECE6]"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  checked={paymentMethod === "RAZORPAY"}
                  onChange={() => setSelectedPaymentMethod("RAZORPAY")}
                  className="mt-1 accent-[#171717]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-sm text-[#171717]">
                    <CreditCard className="w-4 h-4" />
                    <span>
                      Pay Online (UPI Intent, Dynamic QR, Cards via Razorpay)
                    </span>
                  </div>
                  <p className="text-xs text-[#777777] mt-1">
                    Supports GPay, PhonePe, Paytm UPI Intent &amp; QR with instant server verification.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3.5 p-4 rounded-2xl border transition ${
                  !cart.allowCashPayment
                    ? "opacity-50 cursor-not-allowed bg-neutral-100 border-[#ECECE6]"
                    : paymentMethod === "CASH"
                    ? "bg-[#FFF3BF]/60 border-[#FFD43B] cursor-pointer"
                    : "bg-[#FAFAF7] border-[#ECECE6] cursor-pointer"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  disabled={!cart.allowCashPayment}
                  checked={paymentMethod === "CASH"}
                  onChange={() => setSelectedPaymentMethod("CASH")}
                  className="mt-1 accent-[#171717]"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2 font-bold text-sm text-[#171717]">
                    <Banknote className="w-4 h-4" />
                    Cash on Pickup
                  </div>
                  <p className="text-xs text-[#777777] mt-1">
                    {cart.allowCashPayment
                      ? "Pay in cash at the counter when collecting your order."
                      : "Cash on pickup is currently disabled by the canteen admin."}
                  </p>
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Order Summary Sidebar */}
        <div className="lg:col-span-5 bg-[#FAFAF7] rounded-3xl border border-[#ECECE6] p-6 space-y-5 sticky top-24">
          <h2 className="font-bold text-lg text-[#171717]">Order Summary</h2>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {cart.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <VegIndicator isVeg={item.foodItem.isVeg} />
                  <span className="font-medium text-[#171717] truncate">
                    {item.quantity}× {item.foodItem.name}
                  </span>
                </div>
                <span className="font-semibold text-[#171717] shrink-0">
                  {formatCurrency(item.lineTotal)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#E5E5DC] space-y-2 text-sm">
            <div className="flex justify-between text-[#777777]">
              <span>Item Subtotal</span>
              <span>{formatCurrency(cart.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>Taxes ({cart.taxRatePercent}%)</span>
              <span>{formatCurrency(cart.tax)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>Service Charge</span>
              <span>{formatCurrency(cart.serviceCharge)}</span>
            </div>
            <div className="flex justify-between font-extrabold text-lg text-[#171717] pt-3 border-t border-[#E5E5DC]">
              <span>Total Payable</span>
              <span>{formatCurrency(cart.totalAmount)}</span>
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!cart.isCanteenOpen || hasUnavailable}
            loading={submitting}
          >
            {paymentMethod === "CASH"
              ? `Confirm Order — ${formatCurrency(cart.totalAmount)}`
              : `Pay & Confirm — ${formatCurrency(cart.totalAmount)}`}
          </Button>

          <p className="text-[11px] text-[#777777] flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#16A34A]" />
            Prices and totals are verified securely on the server
          </p>
        </div>
      </form>
    </div>
  );
}
