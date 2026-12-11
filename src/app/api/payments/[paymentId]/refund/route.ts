import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { refundRequestSchema } from "@/lib/validations/schemas";
import { initiateRefundForPayment } from "@/services/payment.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ paymentId: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { paymentId } = await context.params;
    const body = await request.json();
    const parsed = refundRequestSchema.parse(body);
    const result = await initiateRefundForPayment(paymentId, admin, parsed);
    return apiSuccess(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
