export interface RazorpayLaunchResult {
  status: "verified" | "failed" | "dismissed" | "not_configured" | "error";
  message?: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: (resp: unknown) => void) => void;
    };
  }
}

export function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export async function initiateRazorpayPayment(params: {
  orderId: string;
  orderNumber: string;
  prefill?: { name?: string; email?: string; contact?: string };
  onComplete: (result: RazorpayLaunchResult) => void | Promise<void>;
}): Promise<void> {
  const payRes = await fetch("/api/payments/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ orderId: params.orderId }),
  });
  const payJson = await payRes.json();

  if (!payRes.ok || !payJson.success) {
    if (payJson.details?.code === "RAZORPAY_NOT_CONFIGURED") {
      await params.onComplete({
        status: "not_configured",
        message: payJson.error,
      });
      return;
    }
    await params.onComplete({
      status: "error",
      message: payJson.error || "Could not initialize payment",
    });
    return;
  }

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    await params.onComplete({
      status: "error",
      message: "Could not load Razorpay Checkout script.",
    });
    return;
  }

  const rp = new window.Razorpay({
    key: payJson.data.keyId,
    amount: payJson.data.amount,
    currency: payJson.data.currency,
    name: "CampusBite",
    description: `Order ${params.orderNumber}`,
    order_id: payJson.data.razorpayOrderId,
    prefill: params.prefill ?? {},
    theme: { color: "#FFD43B" },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      const verifyRes = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: params.orderId,
          razorpayOrderId: response.razorpay_order_id,
          razorpayPaymentId: response.razorpay_payment_id,
          razorpaySignature: response.razorpay_signature,
        }),
      });
      const verifyJson = await verifyRes.json();
      if (verifyRes.ok && verifyJson.success) {
        await params.onComplete({ status: "verified" });
      } else {
        await params.onComplete({
          status: "failed",
          message: verifyJson.error || "Payment verification failed",
        });
      }
    },
    modal: {
      ondismiss: () => {
        void params.onComplete({ status: "dismissed" });
      },
    },
  });

  rp.on("payment.failed", () => {
    void params.onComplete({ status: "failed", message: "Payment failed" });
  });

  rp.open();
}
