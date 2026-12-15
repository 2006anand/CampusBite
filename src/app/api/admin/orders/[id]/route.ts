import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { deleteOrderByAdmin, getOrderByIdForActor } from "@/services/order.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const order = await getOrderByIdForActor(id, admin);
    return apiSuccess({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const result = await deleteOrderByAdmin(id, admin.id);
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
