import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { createPaymentOrderSchema } from "@/lib/validations/schemas";
import { createGatewayOrderForOrder } from "@/services/payment.service";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`pay-create:${user.id}:${ip}`, 15, 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many payment attempts. Please wait.", 429);
    }

    const body = await request.json();
    const parsed = createPaymentOrderSchema.parse(body);
    const data = await createGatewayOrderForOrder(parsed.orderId, user);
    return apiSuccess(data);
  } catch (err) {
    return handleApiError(err);
  }
}
