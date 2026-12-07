import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { listCategories } from "@/services/food.service";

export async function GET() {
  try {
    const categories = await listCategories(false);
    return apiSuccess({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}
