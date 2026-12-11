import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { verifyPaymentSchema } from "@/lib/validations/schemas";
import { verifyGatewayPayment } from "@/services/payment.service";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pay-verify:${user.id}:${ip}`, 20, 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many verification requests. Please wait.", 429);
    }

    const body = await request.json();
    const parsed = verifyPaymentSchema.parse(body);
    const result = await verifyGatewayPayment(parsed, user);
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
