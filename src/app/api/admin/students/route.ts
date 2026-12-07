import { prisma } from "@/lib/db/prisma";
import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";

export async function GET(request: Request) {
  try {
    await requireRole(["ADMIN"]);
    const url = new URL(request.url);
    const search = url.searchParams.get("search")?.trim();

    const students = await prisma.user.findMany({
      where: {
        role: "STUDENT",
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: "insensitive" } },
                { email: { contains: search, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        isActive: true,
        createdAt: true,
        _count: { select: { orders: true } },
        orders: {
          where: { orderStatus: { notIn: ["CANCELLED", "REJECTED"] } },
          select: { totalAmount: true },
        },
      },
    });

    return apiSuccess({
      students: students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        phone: s.phone,
        isActive: s.isActive,
        createdAt: s.createdAt.toISOString(),
        orderCount: s._count.orders,
        totalSpent: s.orders.reduce((acc, o) => acc + Number(o.totalAmount), 0),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
