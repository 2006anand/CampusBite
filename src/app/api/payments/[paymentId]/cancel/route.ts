import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth } from "@/lib/auth/session";
import { cancelPaymentSchema } from "@/lib/validations/schemas";
import { markPaymentCancelledOrFailed } from "@/services/payment.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const user = await requireAuth();
    const { paymentId } = await context.params;
    const body = await request.json().catch(() => ({}));
    const parsed = cancelPaymentSchema.parse(body);
    const payment = await markPaymentCancelledOrFailed(
      paymentId,
      user,
      "CANCELLED",
      parsed.reason ? { description: parsed.reason } : undefined
    );
    return apiSuccess({ payment });
  } catch (err) {
    return handleApiError(err);
  }
}
