"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { OrderStatus, UserRole } from "@prisma/client";
import {
  ChefHat,
  Clock,
  RefreshCw,
  LogOut,
  CheckCircle2,
  Flame,
  PackageCheck,
  LayoutDashboard,
  UtensilsCrossed,
  ArrowLeft,
} from "lucide-react";
import type { OrderDTO } from "@/types";
import { formatTimeOnly } from "@/lib/utils/format";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";

export function KitchenBoardClient({
  initialOrders,
  userRole,
  userName,
}: {
  initialOrders: OrderDTO[];
  userRole: UserRole;
  userName: string;
}) {
  const { logout, showToast } = useApp();
  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [refreshing, setRefreshing] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [autoPoll, setAutoPoll] = useState(true);
  const [lastSynced, setLastSynced] = useState<string>("Just now");

  const fetchOrders = useCallback(async () => {
    try {
      setRefreshing(true);
      const res = await fetch("/api/kitchen/orders", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data?.orders) {
        setOrders(json.data.orders);
        setLastSynced(formatTimeOnly(new Date()));
      }
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!autoPoll) return;
    const timer = setInterval(() => {
      void fetchOrders();
    }, 10000);
    return () => clearInterval(timer);
  }, [autoPoll, fetchOrders]);

  const handleTransition = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/kitchen/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderStatus: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not update order status", "error");
        return;
      }
      showToast(`Order moved to ${nextStatus.replaceAll("_", " ")}`, "success");
      await fetchOrders();
    } finally {
      setUpdatingId(null);
    }
  };

  const columns: Array<{
    title: string;
    subtitle: string;
    accent: string;
    items: OrderDTO[];
    renderAction: (order: OrderDTO) => React.ReactNode;
  }> = [
    {
      title: "New Orders",
      subtitle: "Pending & Confirmed",
      accent: "bg-[#FFD43B] text-[#171717]",
      items: orders.filter(
        (o) => o.orderStatus === "PENDING" || o.orderStatus === "CONFIRMED"
      ),
      renderAction: (order) => (
        <Button
          size="sm"
          className="w-full"
          loading={updatingId === order.id}
          onClick={() => void handleTransition(order.id, "PREPARING")}
        >
          <Flame className="w-4 h-4" />
          Start Preparing
        </Button>
      ),
    },
    {
      title: "Preparing",
      subtitle: "Currently Cooking",
      accent: "bg-orange-100 text-orange-900",
      items: orders.filter((o) => o.orderStatus === "PREPARING"),
      renderAction: (order) => (
        <Button
          size="sm"
          variant="dark"
          className="w-full"
          loading={updatingId === order.id}
          onClick={() => void handleTransition(order.id, "READY_FOR_PICKUP")}
        >
          <PackageCheck className="w-4 h-4" />
          Mark Ready for Pickup
        </Button>
      ),
    },
    {
      title: "Ready for Pickup",
      subtitle: "Waiting at Counter",
      accent: "bg-emerald-100 text-emerald-900",
      items: orders.filter((o) => o.orderStatus === "READY_FOR_PICKUP"),
      renderAction: (order) => (
        <Button
          size="sm"
          variant="secondary"
          className="w-full"
          loading={updatingId === order.id}
          onClick={() => void handleTransition(order.id, "COMPLETED")}
        >
          <CheckCircle2 className="w-4 h-4" />
          Mark Completed
        </Button>
      ),
    },
    {
      title: "Completed",
      subtitle: "Last 24 hours",
      accent: "bg-neutral-200 text-neutral-800",
      items: orders.filter((o) => o.orderStatus === "COMPLETED"),
      renderAction: () => (
        <div className="text-center text-xs font-semibold text-[#16A34A] py-1">
          Picked up ✓
        </div>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#ECECE6] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FFD43B] flex items-center justify-center">
            <ChefHat className="w-5 h-5 text-[#171717]" />
          </div>
          <div>
            <h1 className="font-extrabold text-base sm:text-lg text-[#171717] leading-none">
              CampusBite Kitchen Display
            </h1>
            <p className="text-[11px] text-[#777777] mt-0.5">
              Staff: {userName} • Last synced {lastSynced}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Link href={userRole === "ADMIN" ? "/admin/dashboard" : "/"}>
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">
                {userRole === "ADMIN" ? "Back to Admin" : "Back to Home"}
              </span>
            </Button>
          </Link>

          <button
            type="button"
            onClick={() => setAutoPoll((v) => !v)}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-semibold border cursor-pointer ${
              autoPoll
                ? "bg-emerald-50 border-emerald-200 text-[#16A34A]"
                : "bg-white border-[#E5E5DC] text-[#777777]"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                autoPoll ? "bg-[#16A34A] animate-pulse" : "bg-neutral-400"
              }`}
            />
            {autoPoll ? "Live Sync (10s)" : "Auto-Sync Paused"}
          </button>

          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void fetchOrders()}
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>

          {userRole === "ADMIN" && (
            <Link href="/admin/dashboard">
              <Button variant="dark" size="sm">
                <LayoutDashboard className="w-4 h-4" />
                Admin
              </Button>
            </Link>
          )}

          <Button variant="ghost" size="sm" onClick={() => void logout()}>
            <LogOut className="w-4 h-4 text-[#DC2626]" />
            <span className="hidden sm:inline text-[#DC2626]">Logout</span>
          </Button>
        </div>
      </header>

      {/* 4-Column Kanban Board */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5 items-start">
          {columns.map((col) => (
            <section
              key={col.title}
              className="bg-white rounded-3xl border border-[#ECECE6] p-4 flex flex-col gap-3.5 min-h-[420px]"
            >
              <div className="flex items-center justify-between px-1 pb-2 border-b border-[#F0F0E8]">
                <div>
                  <h2 className="font-extrabold text-base text-[#171717]">
                    {col.title}
                  </h2>
                  <p className="text-[11px] text-[#777777]">{col.subtitle}</p>
                </div>
                <span
                  className={`min-w-7 h-7 px-2 rounded-full flex items-center justify-center text-xs font-extrabold ${col.accent}`}
                >
                  {col.items.length}
                </span>
              </div>

              {col.items.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 text-[#999999]">
                  <UtensilsCrossed className="w-7 h-7 mb-2 opacity-40" />
                  <p className="text-xs font-medium">No orders in this stage</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {col.items.map((order) => (
                    <article
                      key={order.id}
                      className="rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] p-4 space-y-3 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-mono font-extrabold text-base text-[#171717]">
                            {order.orderNumber}
                          </span>
                          <p className="text-xs text-[#777777] mt-0.5">
                            Ordered {formatTimeOnly(order.createdAt)}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-[#FFF3BF] text-[#171717] text-[11px] font-bold inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {order.pickupTime}
                        </span>
                      </div>

                      <ul className="space-y-1.5 bg-white rounded-xl p-3 border border-[#F0F0E8]">
                        {order.items.map((it) => (
                          <li
                            key={it.id}
                            className="flex items-center justify-between text-sm font-semibold text-[#171717]"
                          >
                            <span>
                              <span className="inline-block min-w-6 font-extrabold text-[#171717]">
                                {it.quantity}×
                              </span>
                              {it.itemName}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.specialInstructions && (
                        <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                          <strong>Note:</strong> {order.specialInstructions}
                        </div>
                      )}

                      <div>{col.renderAction(order)}</div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
