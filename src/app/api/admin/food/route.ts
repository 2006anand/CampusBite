import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { foodItemSchema } from "@/lib/validations/schemas";
import { createFoodItem, listFoodItems } from "@/services/food.service";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const url = new URL(request.url);
    const search = url.searchParams.get("search") ?? undefined;
    const category = url.searchParams.get("category") ?? undefined;
    const result = await listFoodItems({
      search,
      category,
      includeUnavailable: true,
      limit: 100,
    });
    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json();
    const parsed = foodItemSchema.parse(body);
    const item = await createFoodItem(admin.id, parsed);
    return apiSuccess({ item }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
