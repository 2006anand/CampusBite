import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { updateCartItemSchema } from "@/lib/validations/schemas";
import { removeCartItem, updateCartItemQty } from "@/services/cart.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const body = await request.json();
    const parsed = updateCartItemSchema.parse(body);
    const cart = await updateCartItemQty(user.id, id, parsed.quantity);
    return apiSuccess({ cart });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const cart = await removeCartItem(user.id, id);
    return apiSuccess({ cart });
  } catch (err) {
    return handleApiError(err);
  }
}
