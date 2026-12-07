import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { listKitchenOrders } from "@/services/order.service";

export async function GET() {
  try {
    await requireRole(["KITCHEN", "ADMIN"]);
    const orders = await listKitchenOrders();
    return apiSuccess({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}
