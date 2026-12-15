import React from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getAdminAnalytics } from "@/services/analytics.service";
import { listAllOrders } from "@/services/order.service";
import { listCategories, listFoodItems } from "@/services/food.service";
import { getCanteenSettings } from "@/services/settings.service";
import { AdminDashboardClient } from "@/components/dashboard/admin/AdminDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard",
};

export default async function AdminDashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?session_invalid=1&redirect=/admin/dashboard");
  }
  if (user.role !== "ADMIN") {
    redirect(user.role === "KITCHEN" ? "/kitchen" : "/student/dashboard");
  }

  const [
    analytics,
    ordersData,
    foodsData,
    categories,
    studentsRaw,
    paymentsRaw,
    settings,
  ] = await Promise.all([
    getAdminAnalytics(14),
    listAllOrders({ page: 1, limit: 10 }),
    listFoodItems({ includeUnavailable: true, limit: 100 }),
    listCategories(true),
    prisma.user.findMany({
      where: { role: "STUDENT" },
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
    }),
    prisma.payment.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        order: {
          select: {
            orderNumber: true,
            user: { select: { name: true, email: true } },
          },
        },
        refunds: {
          orderBy: { createdAt: "desc" },
        },
      },
    }),
    getCanteenSettings(),
  ]);

  const students = studentsRaw.map((s) => ({
    id: s.id,
    name: s.name,
    email: s.email,
    phone: s.phone,
    isActive: s.isActive,
    createdAt: s.createdAt.toISOString(),
    orderCount: s._count.orders,
    totalSpent: s.orders.reduce((acc, o) => acc + Number(o.totalAmount), 0),
  }));

  const payments = paymentsRaw.map((p) => ({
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
  }));

  return (
    <AdminDashboardClient
      initialAnalytics={analytics}
      initialOrders={ordersData.orders}
      initialOrdersTotal={ordersData.total}
      initialOrdersTotalPages={ordersData.totalPages}
      initialFoods={foodsData.items}
      initialCategories={categories}
      initialStudents={students}
      initialPayments={payments}
      initialSettings={settings}
    />
  );
}
