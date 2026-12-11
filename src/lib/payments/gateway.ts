export type SupportedPaymentProvider = "RAZORPAY";

export interface GatewayOrderInput {
  amountPaise: number;
  currency: "INR";
  receipt: string;
  notes?: Record<string, string>;
}

export interface GatewayOrderResult {
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  publicKeyId: string;
}

export interface GatewayPaymentDetails {
  providerPaymentId: string;
  providerOrderId: string;
  amountPaise: number;
  currency: string;
  status: string;
  method: string | null;
  transactionReference: string | null;
  failureCode: string | null;
  failureDescription: string | null;
}

export interface GatewayRefundInput {
  providerPaymentId: string;
  amountPaise: number;
  notes?: Record<string, string>;
}

export interface GatewayRefundResult {
  providerRefundId: string;
  amountPaise: number;
  status: "PENDING" | "PROCESSED" | "FAILED";
}

export interface PaymentGatewayProvider {
  readonly providerName: SupportedPaymentProvider;
  isConfigured(): boolean;
  createOrder(input: GatewayOrderInput): Promise<GatewayOrderResult>;
  verifyCheckoutSignature(input: {
    providerOrderId: string;
    providerPaymentId: string;
    signature: string;
  }): boolean;
  fetchPaymentDetails(
    providerPaymentId: string
  ): Promise<GatewayPaymentDetails | null>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  createRefund(input: GatewayRefundInput): Promise<GatewayRefundResult>;
}
