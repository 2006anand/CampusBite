import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { getPaymentByIdForActor } from "@/services/payment.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const user = await requireAuth();
    const { paymentId } = await context.params;
    const payment = await getPaymentByIdForActor(paymentId, user);
    return apiSuccess({ refunds: payment.refunds ?? [] });
  } catch (err) {
    return handleApiError(err);
  }
}
