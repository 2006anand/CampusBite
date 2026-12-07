import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { getAdminAnalytics } from "@/services/analytics.service";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const url = new URL(request.url);
    const days = Number(url.searchParams.get("days") ?? "14");
    const analytics = await getAdminAnalytics(Number.isFinite(days) ? days : 14);
    return apiSuccess(analytics);
  } catch (err) {
    return handleApiError(err);
  }
}
