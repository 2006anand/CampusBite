import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { updateOrderStatus } from "@/services/order.service";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const order = await updateOrderStatus(id, user, "CANCELLED");
    return apiSuccess({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
