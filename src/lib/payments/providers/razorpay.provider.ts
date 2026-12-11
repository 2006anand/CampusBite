import type {
  GatewayOrderInput,
  GatewayOrderResult,
  GatewayPaymentDetails,
  GatewayRefundInput,
  GatewayRefundResult,
  PaymentGatewayProvider,
} from "@/lib/payments/gateway";
import {
  getRazorpayClient,
  isRazorpayConfigured,
  verifyRazorpaySignature,
  verifyRazorpayWebhookSignature,
} from "@/lib/payments/razorpay";

interface RazorpayPaymentFetchResponse {
  id: string;
  order_id?: string;
  amount?: number;
  currency?: string;
  status?: string;
  method?: string;
  vpa?: string;
  error_code?: string | null;
  error_description?: string | null;
  acquirer_data?: {
    rrn?: string;
    upi_transaction_id?: string;
    bank_transaction_id?: string;
  };
}

interface RazorpayRefundResponse {
  id: string;
  amount?: number;
  status?: string;
}

export class RazorpayGatewayProvider implements PaymentGatewayProvider {
  readonly providerName = "RAZORPAY" as const;

  isConfigured(): boolean {
    return isRazorpayConfigured();
  }

  async createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult> {
    const client = getRazorpayClient();
    const rpOrder = await client.orders.create({
      amount: input.amountPaise,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes,
    });

    return {
      providerOrderId: rpOrder.id,
      amountPaise: Number(rpOrder.amount),
      currency: rpOrder.currency,
      publicKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ?? "",
    };
  }

  verifyCheckoutSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean {
    return verifyRazorpaySignature(
      input.providerOrderId,
      input.providerPaymentId,
      input.signature
    );
  }

  async fetchPaymentDetails(
    providerPaymentId: string
  ): Promise<GatewayPaymentDetails | null> {
    if (!this.isConfigured()) return null;
    const client = getRazorpayClient();
    const payment = (await client.payments.fetch(
      providerPaymentId
    )) as unknown as RazorpayPaymentFetchResponse;

    const txRef =
      payment.acquirer_data?.rrn ??
      payment.acquirer_data?.upi_transaction_id ??
      payment.acquirer_data?.bank_transaction_id ??
      payment.vpa ??
      null;

    return {
      providerPaymentId: payment.id,
      providerOrderId: payment.order_id ?? "",
      amountPaise: Number(payment.amount ?? 0),
      currency: payment.currency ?? "INR",
      status: payment.status ?? "unknown",
      method: payment.method ?? null,
      transactionReference: txRef,
      failureCode: payment.error_code ?? null,
      failureDescription: payment.error_description ?? null,
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    return verifyRazorpayWebhookSignature(rawBody, signature);
  }

  async createRefund(input: GatewayRefundInput): Promise<GatewayRefundResult> {
    const client = getRazorpayClient();
    const refund = (await client.payments.refund(input.providerPaymentId, {
      amount: input.amountPaise,
      notes: input.notes,
    })) as unknown as RazorpayRefundResponse;

    const rawStatus = (refund.status ?? "pending").toLowerCase();
    const status =
      rawStatus === "processed"
        ? "PROCESSED"
        : rawStatus === "failed"
        ? "FAILED"
        : "PENDING";

    return {
      providerRefundId: refund.id,
      amountPaise: Number(refund.amount ?? input.amountPaise),
      status,
    };
  }
}

export const defaultPaymentGateway: PaymentGatewayProvider =
  new RazorpayGatewayProvider();
