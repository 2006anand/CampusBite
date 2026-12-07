import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { getUserCartSummary } from "@/services/cart.service";

export async function GET() {
  try {
    const user = await requireAuth();
    const cart = await getUserCartSummary(user.id);
    return apiSuccess({ cart });
  } catch (err) {
    return handleApiError(err);
  }
}
