import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { createOrderSchema } from "@/lib/validations/schemas";
import { createOrderFromCart, getOrdersForUser } from "@/services/order.service";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";

export async function GET() {
  try {
    const user = await requireAuth();
    const orders = await getOrdersForUser(user.id);
    return apiSuccess({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const ip = getClientIp(request);
    const rl = checkRateLimit(`order:${user.id}:${ip}`, 10, 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many order submissions. Please wait a moment.", 429);
    }

    const body = await request.json();
    const parsed = createOrderSchema.parse(body);
    const order = await createOrderFromCart(user.id, parsed);
    return apiSuccess({ order }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
