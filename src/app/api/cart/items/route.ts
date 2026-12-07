import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { addToCartSchema } from "@/lib/validations/schemas";
import { addToUserCart } from "@/services/cart.service";

export async function POST(request: Request) {
  try {
    const user = await requireAuth();
    const body = await request.json();
    const parsed = addToCartSchema.parse(body);
    const cart = await addToUserCart(user.id, parsed.foodItemId, parsed.quantity);
    return apiSuccess({ cart }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
