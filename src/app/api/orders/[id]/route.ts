import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { getOrderByIdForActor } from "@/services/order.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const order = await getOrderByIdForActor(id, user);
    return apiSuccess({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
