"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  Utensils,
  ShoppingBag,
  Clock,
  History,
  Bell,
  User as UserIcon,
  LogOut,
  Plus,
  Minus,
  Trash2,
  Receipt,
  RefreshCw,
  RotateCcw,
  ArrowRight,
  ArrowLeft,
  CheckCheck,
  UtensilsCrossed,
  CreditCard,
  Banknote,
  QrCode,
} from "lucide-react";
import type {
  CategoryDTO,
  FoodItemDTO,
  NotificationDTO,
  OrderDTO,
  SessionUserDTO,
} from "@/types";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { initiateRazorpayPayment } from "@/lib/payments/razorpay-client";
import { ORDER_STATUS_META } from "@/lib/utils/order-status";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";
import { StatusBadge, VegIndicator } from "@/components/ui/Badge";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { OrderStatusTracker } from "@/components/orders/OrderStatusTracker";
import { OrderReceiptModal } from "@/components/orders/OrderReceiptModal";
import { CustomQrBill } from "@/components/orders/CustomQrBill";
import { MenuExplorer } from "@/components/food/MenuExplorer";
import { PaginationControls } from "@/components/ui/PaginationControls";

type StudentTab =
  | "overview"
  | "menu"
  | "cart"
  | "orders"
  | "history"
  | "notifications"
  | "profile";

const STUDENT_TAB_ORDER: StudentTab[] = [
  "overview",
  "menu",
  "cart",
  "orders",
  "history",
  "notifications",
  "profile",
];

const HISTORY_PAGE_SIZE = 8;

export function StudentDashboardClient({
  initialUser,
  initialOrders,
  initialNotifications,
  featuredFoods,
  allFoods,
  categories,
}: {
  initialUser: SessionUserDTO;
  initialOrders: OrderDTO[];
  initialNotifications: NotificationDTO[];
  featuredFoods: FoodItemDTO[];
  allFoods: FoodItemDTO[];
  categories: CategoryDTO[];
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    cart,
    addToCart,
    updateCartQty,
    removeFromCart,
    refreshUser,
    logout,
    showToast,
  } = useApp();

  const initialTabParam = searchParams.get("tab") as StudentTab | null;
  const [activeTab, setActiveTab] = useState<StudentTab>(
    initialTabParam &&
      [
        "overview",
        "menu",
        "cart",
        "orders",
        "history",
        "notifications",
        "profile",
      ].includes(initialTabParam)
      ? initialTabParam
      : "overview"
  );

  const [orders, setOrders] = useState<OrderDTO[]>(initialOrders);
  const [historyPage, setHistoryPage] = useState(1);
  const [notifications, setNotifications] =
    useState<NotificationDTO[]>(initialNotifications);
  const [receiptOrder, setReceiptOrder] = useState<OrderDTO | null>(null);
  const [qrBillOrder, setQrBillOrder] = useState<OrderDTO | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderDTO | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reorderingId, setReorderingId] = useState<string | null>(null);
  const [payingOrderId, setPayingOrderId] = useState<string | null>(null);
  const [refreshingOrders, setRefreshingOrders] = useState(false);

  // Profile form state
  const [profileName, setProfileName] = useState(initialUser.name);
  const [profilePhone, setProfilePhone] = useState(initialUser.phone ?? "");
  const [savingProfile, setSavingProfile] = useState(false);

  const refreshData = useCallback(async () => {
    try {
      setRefreshingOrders(true);
      const [ordersRes, notifRes] = await Promise.all([
        fetch("/api/orders", { cache: "no-store" }),
        fetch("/api/notifications", { cache: "no-store" }),
      ]);
      const [ordersJson, notifJson] = await Promise.all([
        ordersRes.json(),
        notifRes.json(),
      ]);
      if (ordersJson.success) setOrders(ordersJson.data.orders);
      if (notifJson.success) setNotifications(notifJson.data.notifications);
    } finally {
      setRefreshingOrders(false);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshData();
    }, 15000);
    return () => clearInterval(interval);
  }, [refreshData]);

  const activeOrders = orders.filter((o) =>
    [
      "PAYMENT_PENDING",
      "PENDING",
      "CONFIRMED",
      "PREPARING",
      "READY_FOR_PICKUP",
    ].includes(o.orderStatus)
  );
  const pastOrders = orders.filter((o) =>
    ["COMPLETED", "CANCELLED", "REJECTED"].includes(o.orderStatus)
  );
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${cancelTarget.id}/cancel`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not cancel order", "error");
        return;
      }
      showToast(`Order ${cancelTarget.orderNumber} cancelled`, "info");
      setCancelTarget(null);
      await refreshData();
    } finally {
      setCancelling(false);
    }
  };

  const handleQuickReorder = async (order: OrderDTO) => {
    setReorderingId(order.id);
    let added = 0;
    for (const item of order.items) {
      if (item.foodItemId) {
        const ok = await addToCart(item.foodItemId, item.quantity);
        if (ok) added += 1;
      }
    }
    setReorderingId(null);
    if (added > 0) {
      setActiveTab("cart");
    } else {
      showToast("None of the items in this order are currently available", "error");
    }
  };

  const handleMarkNotificationsRead = async (id?: string) => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(id ? { id } : { markAll: true }),
    });
    await refreshData();
  };

  const handleRetryPayment = async (order: OrderDTO) => {
    setPayingOrderId(order.id);
    try {
      await initiateRazorpayPayment({
        orderId: order.id,
        orderNumber: order.orderNumber,
        retryPaymentId:
          order.latestPayment &&
          ["FAILED", "CANCELLED", "EXPIRED"].includes(order.latestPayment.status)
            ? order.latestPayment.id
            : undefined,
        prefill: {
          name: initialUser.name,
          email: initialUser.email,
          contact: initialUser.phone ?? "",
        },
        onComplete: async (result) => {
          setPayingOrderId(null);
          if (result.status === "verified") {
            showToast(
              `Payment verified! Order ${order.orderNumber} confirmed.`,
              "success"
            );
            await refreshData();
          } else if (result.status === "not_configured") {
            showToast(
              "Razorpay credentials are not configured in .env yet.",
              "error"
            );
          } else if (result.status === "dismissed") {
            showToast("Payment window closed", "info");
          } else {
            showToast(result.message || "Payment failed", "error");
            await refreshData();
          }
        },
      });
    } catch {
      setPayingOrderId(null);
      showToast("Could not open payment checkout", "error");
    }
  };

  const handleSwitchOrderToCash = async (order: OrderDTO) => {
    setPayingOrderId(order.id);
    try {
      const res = await fetch(`/api/orders/${order.id}/switch-to-cash`, {
        method: "PATCH",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not switch to Cash on Pickup", "error");
        return;
      }
      showToast(
        `Order ${order.orderNumber} switched to Cash on Pickup!`,
        "success"
      );
      await refreshData();
    } finally {
      setPayingOrderId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to update profile", "error");
        return;
      }
      await refreshUser();
      showToast("Profile updated successfully!", "success");
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems: Array<{
    id: StudentTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "menu", label: "Browse Menu", icon: Utensils },
    {
      id: "cart",
      label: "My Cart",
      icon: ShoppingBag,
      badge: cart?.itemCount ?? 0,
    },
    {
      id: "orders",
      label: "My Orders",
      icon: Clock,
      badge: activeOrders.length,
    },
    { id: "history", label: "Order History", icon: History },
    {
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadCount,
    },
    { id: "profile", label: "Profile", icon: UserIcon },
  ];

  const displayName = user?.name ?? initialUser.name;
  const studentTabIdx = STUDENT_TAB_ORDER.indexOf(activeTab);

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-56 bg-white border-b lg:border-b-0 lg:border-r border-[#ECECE6] p-4 lg:p-5 flex flex-col shrink-0 no-print">
        <Link href="/" className="flex items-center gap-2.5 mb-6 px-1">
          <div className="w-9 h-9 rounded-xl bg-[#FFD43B] flex items-center justify-center">
            <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
          </div>
          <div>
            <span className="font-extrabold text-base text-[#171717] block leading-none">
              CampusBite
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#777777]">
              Student Portal
            </span>
          </div>
        </Link>

        <nav className="flex lg:flex-col gap-1.5 overflow-x-auto pb-2 lg:pb-0 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-[#FFD43B] text-[#171717] shadow-xs"
                    : "text-[#555555] hover:bg-[#FAFAF7] hover:text-[#171717]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-[#171717] text-white"
                        : "bg-[#FFF3BF] text-[#171717]"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block pt-4 mt-4 border-t border-[#ECECE6] space-y-1">
          <Link
            href="/"
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#555555] hover:bg-[#FAFAF7] hover:text-[#171717] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#DC2626] hover:bg-red-50 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171717]">
              {activeTab === "overview" && `Hey, ${displayName.split(" ")[0]} 👋`}
              {activeTab === "menu" && "Browse Campus Menu"}
              {activeTab === "cart" && "My Cart"}
              {activeTab === "orders" && "Live Order Tracking"}
              {activeTab === "history" && "Order History"}
              {activeTab === "notifications" && "Notifications"}
              {activeTab === "profile" && "Student Profile"}
            </h1>
            <p className="text-sm text-[#777777] mt-0.5">
              Tap. Order. Eat. — Manage your meals and live pickups.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {studentTabIdx > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab(STUDENT_TAB_ORDER[studentTabIdx - 1])}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            )}
            {studentTabIdx < STUDENT_TAB_ORDER.length - 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab(STUDENT_TAB_ORDER[studentTabIdx + 1])}
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={refreshingOrders}
              onClick={() => void refreshData()}
            >
              <RefreshCw className="w-4 h-4" />
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => setActiveTab("menu")}
            >
              Order Food
            </Button>
          </div>
        </div>

        {/* OVERVIEW TAB */}
        {activeTab === "overview" && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#777777]">
                  Active Orders
                </p>
                <p className="text-3xl font-extrabold text-[#171717] mt-2">
                  {activeOrders.length}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-bold text-[#171717] hover:underline mt-2 inline-block cursor-pointer"
                >
                  Track live status →
                </button>
              </div>
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#777777]">
                  Total Orders Placed
                </p>
                <p className="text-3xl font-extrabold text-[#171717] mt-2">
                  {orders.length}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("history")}
                  className="text-xs font-bold text-[#171717] hover:underline mt-2 inline-block cursor-pointer"
                >
                  View order history →
                </button>
              </div>
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#777777]">
                  Items in Cart
                </p>
                <p className="text-3xl font-extrabold text-[#171717] mt-2">
                  {cart?.itemCount ?? 0}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("cart")}
                  className="text-xs font-bold text-[#171717] hover:underline mt-2 inline-block cursor-pointer"
                >
                  Go to cart →
                </button>
              </div>
            </div>

            {/* Active Order Tracker Highlight */}
            {activeOrders.length > 0 && (
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg text-[#171717]">
                    Active Order Progress
                  </h2>
                  <span className="font-mono text-sm font-bold text-[#171717]">
                    {activeOrders[0].orderNumber}
                  </span>
                </div>
                <OrderStatusTracker
                  status={activeOrders[0].orderStatus}
                  rejectionReason={activeOrders[0].rejectionReason}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0F0E8] text-sm">
                  <span className="text-[#555555]">
                    Pickup: <strong>{activeOrders[0].pickupTime}</strong>
                  </span>
                  <span className="font-bold text-[#171717]">
                    {formatCurrency(activeOrders[0].totalAmount)}
                  </span>
                </div>
              </div>
            )}

            {/* Quick Reorder & Recent Orders */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-4">
                <h2 className="font-bold text-lg text-[#171717]">
                  Quick Reorder
                </h2>
                {orders.length === 0 ? (
                  <p className="text-sm text-[#777777]">
                    Your past meals will appear here for one-tap reordering.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {orders.slice(0, 3).map((order) => (
                      <div
                        key={order.id}
                        className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#171717] truncate">
                            {order.items
                              .map((i) => `${i.quantity}× ${i.itemName}`)
                              .join(", ")}
                          </p>
                          <p className="text-xs text-[#777777] mt-0.5">
                            {order.orderNumber} •{" "}
                            {formatCurrency(order.totalAmount)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={reorderingId === order.id}
                          onClick={() => void handleQuickReorder(order)}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reorder
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-lg text-[#171717]">
                    Recommended For You
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab("menu")}
                    className="text-xs font-bold text-[#171717] hover:underline cursor-pointer"
                  >
                    See all
                  </button>
                </div>
                <div className="space-y-3">
                  {featuredFoods.slice(0, 3).map((food) => {
                    const inCart = cart?.items.find(
                      (ci) => ci.foodItemId === food.id
                    );
                    return (
                      <div
                        key={food.id}
                        className="p-3 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] flex items-center gap-3"
                      >
                        <img
                          src={food.image}
                          alt={food.name}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-bold text-sm text-[#171717] truncate">
                            {food.name}
                          </p>
                          <p className="text-xs font-semibold text-[#555555]">
                            {formatCurrency(food.price)}
                          </p>
                        </div>
                        {food.isAvailable && inCart ? (
                          <div className="inline-flex items-center justify-between h-9 min-w-[96px] px-1 rounded-xl bg-[#FFD43B] border border-[#f2c41e]">
                            <button
                              type="button"
                              onClick={() =>
                                void updateCartQty(inCart.id, inCart.quantity - 1)
                              }
                              aria-label={`Decrease ${food.name} quantity`}
                              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-black/10 cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-1.5 text-xs font-extrabold text-[#171717] tabular-nums">
                              {inCart.quantity}
                            </span>
                            <button
                              type="button"
                              disabled={inCart.quantity >= 20}
                              onClick={() =>
                                void updateCartQty(inCart.id, inCart.quantity + 1)
                              }
                              aria-label={`Increase ${food.name} quantity`}
                              className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-black/10 disabled:opacity-50 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            disabled={!food.isAvailable}
                            onClick={() => void addToCart(food.id, 1)}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Add
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MENU TAB */}
        {activeTab === "menu" && (
          <MenuExplorer initialItems={allFoods} categories={categories} />
        )}

        {/* CART TAB */}
        {activeTab === "cart" && (
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
            {!cart || cart.items.length === 0 ? (
              <div className="text-center py-14 space-y-3">
                <ShoppingBag className="w-10 h-10 text-[#777777] mx-auto" />
                <h2 className="font-bold text-lg text-[#171717]">
                  Your cart is empty
                </h2>
                <p className="text-sm text-[#777777]">
                  Add items from the canteen menu to proceed with checkout.
                </p>
                <Button onClick={() => setActiveTab("menu")}>
                  Browse Menu
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-7 space-y-3">
                  {cart.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6]"
                    >
                      <img
                        src={item.foodItem.image}
                        alt={item.foodItem.name}
                        className="w-16 h-16 rounded-xl object-cover shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <VegIndicator isVeg={item.foodItem.isVeg} />
                          <p className="font-bold text-sm text-[#171717] truncate">
                            {item.foodItem.name}
                          </p>
                        </div>
                        <p className="text-xs text-[#777777] mt-0.5">
                          {formatCurrency(item.foodItem.price)} each
                        </p>
                      </div>
                      <div className="flex items-center gap-1 bg-white border border-[#E5E5DC] rounded-xl p-1">
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartQty(item.id, item.quantity - 1)
                          }
                          aria-label="Decrease quantity"
                          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#FAFAF7] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void updateCartQty(item.id, item.quantity + 1)
                          }
                          aria-label="Increase quantity"
                          className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#FAFAF7] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="font-bold text-sm text-[#171717] w-20 text-right">
                        {formatCurrency(item.lineTotal)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void removeFromCart(item.id)}
                        aria-label="Remove item"
                        className="p-1.5 text-[#777777] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="lg:col-span-5 bg-[#FAFAF7] rounded-2xl border border-[#ECECE6] p-6 space-y-3 h-fit">
                  <h3 className="font-bold text-base text-[#171717]">
                    Price Breakdown
                  </h3>
                  <div className="flex justify-between text-sm text-[#777777]">
                    <span>Subtotal</span>
                    <span>{formatCurrency(cart.subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-[#777777]">
                    <span>Tax ({cart.taxRatePercent}%)</span>
                    <span>{formatCurrency(cart.tax)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-[#777777]">
                    <span>Service Charge</span>
                    <span>{formatCurrency(cart.serviceCharge)}</span>
                  </div>
                  <div className="flex justify-between font-extrabold text-lg text-[#171717] pt-3 border-t border-[#E5E5DC]">
                    <span>Total</span>
                    <span>{formatCurrency(cart.totalAmount)}</span>
                  </div>
                  <Button
                    className="w-full mt-2"
                    size="lg"
                    onClick={() => router.push("/checkout")}
                  >
                    Proceed to Checkout
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ACTIVE ORDERS TAB */}
        {activeTab === "orders" && (
          <div className="space-y-5">
            {activeOrders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-[#ECECE6] p-12 text-center space-y-3">
                <Clock className="w-10 h-10 text-[#777777] mx-auto" />
                <h2 className="font-bold text-lg text-[#171717]">
                  No active orders right now
                </h2>
                <p className="text-sm text-[#777777]">
                  Place a new order from the menu to track live kitchen progress.
                </p>
                <Button onClick={() => setActiveTab("menu")}>
                  Explore Menu
                </Button>
              </div>
            ) : (
              activeOrders.map((order) => {
                const meta = ORDER_STATUS_META[order.orderStatus];
                return (
                  <div
                    key={order.id}
                    className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-mono font-extrabold text-lg text-[#171717]">
                          {order.orderNumber}
                        </span>
                        <p className="text-xs text-[#777777] mt-0.5">
                          {formatDateTime(order.createdAt)} • Pickup:{" "}
                          <strong>{order.pickupTime}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge
                          label={`${order.paymentMethod} • ${order.paymentStatus}`}
                          className="bg-[#FAFAF7] text-[#171717] border-[#E5E5DC]"
                        />
                        <StatusBadge label={meta.label} className={meta.badgeBg} />
                      </div>
                    </div>

                    <OrderStatusTracker
                      status={order.orderStatus}
                      rejectionReason={order.rejectionReason}
                    />

                    <div className="bg-[#FAFAF7] rounded-2xl p-4 space-y-2 text-sm">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex justify-between text-[#242424]"
                        >
                          <span>
                            {item.quantity}× {item.itemName}
                          </span>
                          <span className="font-semibold">
                            {formatCurrency(item.totalPrice)}
                          </span>
                        </div>
                      ))}
                      {order.specialInstructions && (
                        <p className="text-xs text-[#777777] pt-2 border-t border-[#E5E5DC]">
                          Note: {order.specialInstructions}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div>
                        <p className="font-extrabold text-base text-[#171717]">
                          Total: {formatCurrency(order.totalAmount)}
                        </p>
                        {order.latestPayment?.transactionReference && (
                          <p className="text-[11px] font-mono text-[#777777]">
                            UPI Ref: {order.latestPayment.transactionReference}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        {order.paymentMethod === "RAZORPAY" &&
                          order.paymentStatus !== "PAID" &&
                          (order.orderStatus === "PENDING" ||
                            order.orderStatus === "PAYMENT_PENDING") && (
                            <>
                              {cart?.razorpayConfigured !== false ? (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  loading={payingOrderId === order.id}
                                  onClick={() => void handleRetryPayment(order)}
                                >
                                  <CreditCard className="w-4 h-4" />
                                  {order.latestPayment ? "Retry UPI Payment" : "Complete Payment"}
                                </Button>
                              ) : (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  onClick={() => setQrBillOrder(order)}
                                >
                                  <QrCode className="w-4 h-4" />
                                  Pay via QR Bill
                                </Button>
                              )}
                              {cart?.allowCashPayment !== false && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={payingOrderId === order.id}
                                  onClick={() =>
                                    void handleSwitchOrderToCash(order)
                                  }
                                >
                                  <Banknote className="w-4 h-4" />
                                  Pay Cash at Pickup
                                </Button>
                              )}
                            </>
                          )}
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setReceiptOrder(order)}
                        >
                          <Receipt className="w-4 h-4" />
                          Receipt
                        </Button>
                        {(order.orderStatus === "PENDING" ||
                          order.orderStatus === "PAYMENT_PENDING") && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => setCancelTarget(order)}
                          >
                            Cancel Order
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ORDER HISTORY TAB */}
        {activeTab === "history" && (() => {
          const totalHistoryPages = Math.max(
            1,
            Math.ceil(pastOrders.length / HISTORY_PAGE_SIZE)
          );
          const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
          const pagedPastOrders = pastOrders.slice(
            (safeHistoryPage - 1) * HISTORY_PAGE_SIZE,
            safeHistoryPage * HISTORY_PAGE_SIZE
          );

          return (
            <div className="bg-white rounded-3xl border border-[#ECECE6] overflow-hidden">
              {pastOrders.length === 0 ? (
                <div className="p-12 text-center text-sm text-[#777777]">
                  No completed or past orders yet.
                </div>
              ) : (
                <>
                  <div className="divide-y divide-[#F0F0E8]">
                    {pagedPastOrders.map((order) => {
                      const meta = ORDER_STATUS_META[order.orderStatus];
                      return (
                        <div
                          key={order.id}
                          className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2.5">
                              <span className="font-mono font-bold text-sm text-[#171717]">
                                {order.orderNumber}
                              </span>
                              <StatusBadge
                                label={meta.label}
                                className={meta.badgeBg}
                              />
                            </div>
                            <p className="text-sm text-[#242424]">
                              {order.items
                                .map((i) => `${i.quantity}× ${i.itemName}`)
                                .join(", ")}
                            </p>
                            <p className="text-xs text-[#777777]">
                              {formatDateTime(order.createdAt)} •{" "}
                              {order.paymentMethod} ({order.paymentStatus})
                            </p>
                            {order.rejectionReason && (
                              <p className="text-xs text-[#DC2626]">
                                Reason: {order.rejectionReason}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <span className="font-extrabold text-base text-[#171717]">
                              {formatCurrency(order.totalAmount)}
                            </span>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setReceiptOrder(order)}
                            >
                              <Receipt className="w-4 h-4" />
                              Receipt
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={reorderingId === order.id}
                              onClick={() => void handleQuickReorder(order)}
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Reorder
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <PaginationControls
                    page={safeHistoryPage}
                    totalPages={totalHistoryPages}
                    totalItems={pastOrders.length}
                    itemLabel="orders"
                    onPageChange={setHistoryPage}
                  />
                </>
              )}
            </div>
          );
        })()}

        {/* NOTIFICATIONS TAB */}
        {activeTab === "notifications" && (
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-base text-[#171717]">
                Order Alerts & Updates
              </h2>
              {unreadCount > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleMarkNotificationsRead()}
                >
                  <CheckCheck className="w-4 h-4" />
                  Mark all read
                </Button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p className="text-sm text-[#777777] py-8 text-center">
                No notifications yet.
              </p>
            ) : (
              <div className="space-y-3">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    onClick={() => {
                      if (!n.isRead) void handleMarkNotificationsRead(n.id);
                    }}
                    className={`p-4 rounded-2xl border transition cursor-pointer ${
                      n.isRead
                        ? "bg-white border-[#ECECE6]"
                        : "bg-[#FFF3BF]/50 border-[#FFD43B]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-[#171717]">
                        {n.title}
                      </p>
                      <span className="text-[11px] text-[#777777]">
                        {formatDateTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[#555555] mt-1">{n.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* PROFILE TAB */}
        {activeTab === "profile" && (
          <div className="bg-white rounded-3xl border border-[#ECECE6] p-6 max-w-xl">
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Email (Read Only)
                </label>
                <input
                  type="email"
                  disabled
                  value={initialUser.email}
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] bg-[#FAFAF7] text-sm text-[#777777]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-name"
                  className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
                >
                  Full Name
                </label>
                <input
                  id="profile-name"
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              <div>
                <label
                  htmlFor="profile-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
                >
                  Phone Number
                </label>
                <input
                  id="profile-phone"
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              <Button type="submit" loading={savingProfile}>
                Save Changes
              </Button>
            </form>
          </div>
        )}
      </main>

      <OrderReceiptModal
        order={receiptOrder}
        open={Boolean(receiptOrder)}
        onClose={() => setReceiptOrder(null)}
      />

      <Modal
        open={Boolean(qrBillOrder)}
        onClose={() => setQrBillOrder(null)}
        title={
          qrBillOrder
            ? `Pay Bill — ${qrBillOrder.orderNumber}`
            : "Scan QR & Pay Bill"
        }
        description={
          qrBillOrder
            ? `${formatDateTime(qrBillOrder.createdAt)} • Pickup: ${qrBillOrder.pickupTime}`
            : undefined
        }
        maxWidth="max-w-3xl"
      >
        {qrBillOrder && (
          <CustomQrBill
            order={qrBillOrder}
            allowCashFallback={cart?.allowCashPayment !== false}
            switchingToCash={payingOrderId === qrBillOrder.id}
            onSwitchToCash={async () => {
              await handleSwitchOrderToCash(qrBillOrder);
              setQrBillOrder(null);
            }}
            showHeader={false}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={handleCancelOrder}
        loading={cancelling}
        title="Cancel this order?"
        message={`Are you sure you want to cancel order ${cancelTarget?.orderNumber}? This action cannot be undone.`}
        confirmLabel="Yes, Cancel Order"
      />
    </div>
  );
}
