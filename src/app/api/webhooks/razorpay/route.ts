import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { processPaymentWebhook } from "@/services/payment.service";

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") ?? "";
    const eventId = request.headers.get("x-razorpay-event-id");
    const result = await processPaymentWebhook(rawBody, signature, eventId);
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
