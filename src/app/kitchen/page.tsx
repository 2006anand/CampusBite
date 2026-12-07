import React from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUser } from "@/lib/auth/session";
import { listKitchenOrders } from "@/services/order.service";
import { KitchenBoardClient } from "@/components/dashboard/KitchenBoardClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kitchen Display",
};

export default async function KitchenPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login?session_invalid=1&redirect=/kitchen");
  }
  if (user.role !== "KITCHEN" && user.role !== "ADMIN") {
    redirect("/student/dashboard");
  }

  const orders = await listKitchenOrders();

  return (
    <KitchenBoardClient
      initialOrders={orders}
      userRole={user.role}
      userName={user.name}
    />
  );
}
