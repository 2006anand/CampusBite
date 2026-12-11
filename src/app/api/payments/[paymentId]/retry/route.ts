import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { retryPaymentById } from "@/services/payment.service";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pay-retry:${user.id}:${ip}`, 10, 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many retry attempts. Please wait.", 429);
    }

    const { paymentId } = await context.params;
    const data = await retryPaymentById(paymentId, user);
    return apiSuccess(data);
  } catch (err) {
    return handleApiError(err);
  }
}
