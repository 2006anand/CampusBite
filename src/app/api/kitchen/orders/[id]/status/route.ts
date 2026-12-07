import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { updateOrderStatusSchema } from "@/lib/validations/schemas";
import { updateOrderStatus } from "@/services/order.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRole(["KITCHEN", "ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateOrderStatusSchema.parse(body);

    const order = await updateOrderStatus(
      id,
      actor,
      parsed.orderStatus,
      parsed.rejectionReason
    );

    return apiSuccess({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
