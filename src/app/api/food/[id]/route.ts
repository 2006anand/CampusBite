import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { getFoodItemById } from "@/services/food.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const item = await getFoodItemById(id);
    if (!item) {
      return apiError("Food item not found", 404);
    }
    return apiSuccess({ item });
  } catch (err) {
    return handleApiError(err);
  }
}
