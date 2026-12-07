import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { foodItemSchema } from "@/lib/validations/schemas";
import { deleteFoodItem, updateFoodItem } from "@/services/food.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = foodItemSchema.partial().parse(body);
    const item = await updateFoodItem(admin.id, id, parsed);
    return apiSuccess({ item });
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
    await deleteFoodItem(admin.id, id);
    return apiSuccess({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
