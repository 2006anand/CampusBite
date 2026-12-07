import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { categorySchema } from "@/lib/validations/schemas";
import { createCategory, listCategories } from "@/services/food.service";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const categories = await listCategories(true);
    return apiSuccess({ categories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json();
    const parsed = categorySchema.parse(body);
    const category = await createCategory(admin.id, parsed);
    return apiSuccess({ category }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
