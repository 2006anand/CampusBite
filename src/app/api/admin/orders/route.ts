import type { OrderStatus } from "@prisma/client";
import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { listAllOrders } from "@/services/order.service";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const url = new URL(request.url);
    const status = (url.searchParams.get("status") ?? "ALL") as OrderStatus | "ALL";
    const search = url.searchParams.get("search") ?? undefined;
    const dateFrom = url.searchParams.get("dateFrom") ?? undefined;
    const dateTo = url.searchParams.get("dateTo") ?? undefined;
    const page = Number(url.searchParams.get("page") ?? "1");
    const limit = Number(url.searchParams.get("limit") ?? "30");

    const data = await listAllOrders({
      status,
      search,
      dateFrom,
      dateTo,
      page,
      limit,
    });
    return apiSuccess(data);
  } catch (err) {
    return handleApiError(err);
  }
}
