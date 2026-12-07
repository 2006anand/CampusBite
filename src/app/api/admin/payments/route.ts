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
      },
    });

    return apiSuccess({
      payments: payments.map((p) => ({
        id: p.id,
        orderId: p.orderId,
        orderNumber: p.order.orderNumber,
        studentName: p.order.user.name,
        studentEmail: p.order.user.email,
        provider: p.provider,
        providerOrderId: p.providerOrderId,
        providerPaymentId: p.providerPaymentId,
        amount: Number(p.amount),
        status: p.status,
        signatureVerified: p.signatureVerified,
        createdAt: p.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
