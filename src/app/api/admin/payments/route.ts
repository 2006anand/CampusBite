import { prisma } from "@/lib/db/prisma";
import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const payments = await prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            paymentMethod: true,
            paymentStatus: true,
            user: { select: { name: true, email: true } },
          },
        },
        refunds: {
          orderBy: { createdAt: "desc" },
        },
      },
    });

    return apiSuccess({
      payments: payments.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderNumber: p.order.orderNumber,
        internalRef: p.internalRef,
        studentName: p.order.user.name,
        studentEmail: p.order.user.email,
        provider: p.provider,
        providerOrderId: p.providerOrderId,
        providerPaymentId: p.providerPaymentId,
        paymentMethod: p.paymentMethod,
        transactionReference: p.transactionReference,
        amount: Number(p.amount),
        status: p.status,
        signatureVerified: p.signatureVerified,
        paidAt: p.paidAt?.toISOString() ?? null,
        createdAt: p.createdAt.toISOString(),
        refunds: p.refunds.map((r) => ({
          id: r.id,
          paymentId: r.paymentId,
          orderId: r.orderId,
          providerRefundId: r.providerRefundId,
          amount: Number(r.amount),
          reason: r.reason,
          status: r.status,
          initiatedAt: r.initiatedAt.toISOString(),
          processedAt: r.processedAt?.toISOString() ?? null,
        })),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
