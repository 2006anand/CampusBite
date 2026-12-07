import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { listFoodItems } from "@/services/food.service";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const search = url.searchParams.get("search") ?? undefined;
    const category = url.searchParams.get("category") ?? undefined;
    const dietary = url.searchParams.get("dietary");
    const minPriceParam = url.searchParams.get("minPrice");
    const maxPriceParam = url.searchParams.get("maxPrice");
    const featuredOnly = url.searchParams.get("featured") === "true";
    const sortParam = url.searchParams.get("sort") as
      | "featured"
      | "price_asc"
      | "price_desc"
      | "newest"
      | null;
    const pageParam = url.searchParams.get("page");
    const limitParam = url.searchParams.get("limit");

    const result = await listFoodItems({
      search,
      category,
      vegOnly: dietary === "veg",
      nonVegOnly: dietary === "non-veg",
      minPrice: minPriceParam ? Number(minPriceParam) : undefined,
      maxPrice: maxPriceParam ? Number(maxPriceParam) : undefined,
      featuredOnly,
      sort: sortParam ?? "featured",
      page: pageParam ? Number(pageParam) : 1,
      limit: limitParam ? Number(limitParam) : 24,
    });

    return apiSuccess(result);
  } catch (err) {
    return handleApiError(err);
  }
}
