import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { getPaymentsForOrderForActor } from "@/services/payment.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id } = await context.params;
    const payments = await getPaymentsForOrderForActor(id, user);
    return apiSuccess({ payments });
  } catch (err) {
    return handleApiError(err);
  }
}
