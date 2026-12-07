import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { getOrdersForUser } from "@/services/order.service";
import { listCategories, listFoodItems } from "@/services/food.service";
import { prisma } from "@/lib/db/prisma";
import { StudentDashboardClient } from "@/components/dashboard/StudentDashboardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Student Dashboard",
};

export default async function StudentDashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?session_invalid=1&redirect=/student/dashboard");
  }
  if (user.role === "KITCHEN") {
    redirect("/kitchen");
  }

  const [orders, notificationsRaw, featuredRes, allFoodsRes, categories] =
    await Promise.all([
      getOrdersForUser(user.id),
      prisma.notification.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      listFoodItems({ featuredOnly: true, limit: 6 }),
      listFoodItems({ limit: 50 }),
      listCategories(false),
    ]);

  const notifications = notificationsRaw.map((n) => ({
    ...n,
    createdAt: n.createdAt.toISOString(),
  }));

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAF7]" />}>
      <StudentDashboardClient
        initialUser={user}
        initialOrders={orders}
        initialNotifications={notifications}
        featuredFoods={featuredRes.items}
        allFoods={allFoodsRes.items}
        categories={categories}
      />
    </Suspense>
  );
}
