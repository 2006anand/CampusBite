export interface RazorpayLaunchResult {
  status: "verified" | "failed" | "dismissed" | "not_configured" | "error";
  message?: string;
  paymentId?: string;
  providerPaymentId?: string;
  transactionReference?: string | null;
  paymentMethod?: string | null;
  paidAt?: string;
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
  retryPaymentId?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  onComplete: (result: RazorpayLaunchResult) => void | Promise<void>;
}): Promise<void> {
  const endpoint = params.retryPaymentId
    ? `/api/payments/${params.retryPaymentId}/retry`
    : "/api/payments/create-order";

  const payRes = await fetch(endpoint, {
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

  const gatewayPaymentRecordId: string | undefined = payJson.data.paymentId;
  let handled = false;

  const rp = new window.Razorpay({
    key: payJson.data.keyId,
    amount: payJson.data.amount,
    currency: payJson.data.currency,
    name: "CampusBite",
    description: `Order ${params.orderNumber}`,
    order_id: payJson.data.razorpayOrderId,
    prefill: params.prefill ?? {},
    theme: { color: "#FFD43B" },
    // Prioritize UPI Intent & Dynamic UPI QR alongside standard checkout options
    config: {
      display: {
        blocks: {
          upi: {
            name: "Pay via UPI / QR",
            instruments: [{ method: "upi" }],
          },
        },
        sequence: ["block.upi"],
        preferences: {
          show_default_blocks: true,
        },
      },
    },
    handler: async (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      handled = true;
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
        await params.onComplete({
          status: "verified",
          paymentId: verifyJson.data.paymentId,
          providerPaymentId: verifyJson.data.providerPaymentId,
          transactionReference: verifyJson.data.transactionReference,
          paymentMethod: verifyJson.data.paymentMethod,
          paidAt: verifyJson.data.paidAt,
        });
      } else {
        await params.onComplete({
          status: "failed",
          paymentId: gatewayPaymentRecordId,
          message: verifyJson.error || "Payment verification failed",
        });
      }
    },
    modal: {
      ondismiss: () => {
        if (handled) return;
        if (gatewayPaymentRecordId) {
          void fetch(`/api/payments/${gatewayPaymentRecordId}/cancel`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ reason: "Student closed Razorpay checkout" }),
          }).catch(() => {});
        }
        void params.onComplete({
          status: "dismissed",
          paymentId: gatewayPaymentRecordId,
        });
      },
    },
  });

  rp.on("payment.failed", (resp: unknown) => {
    handled = true;
    const errObj = resp as { error?: { description?: string } };
    void params.onComplete({
      status: "failed",
      paymentId: gatewayPaymentRecordId,
      message: errObj?.error?.description || "Payment failed at gateway",
    });
  });

  rp.open();
}
