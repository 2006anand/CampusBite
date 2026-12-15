"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import type { OrderStatus } from "@prisma/client";
import {
  LayoutDashboard,
  ClipboardList,
  Utensils,
  FolderTree,
  Users,
  ChefHat,
  CreditCard,
  BarChart3,
  Settings,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Upload,
  Search,
  RefreshCw,
  UtensilsCrossed,
  ArrowLeft,
  ArrowRight,
  Check,
  X,
  KeyRound,
} from "lucide-react";
import type {
  CanteenSettingsDTO,
  CategoryDTO,
  FoodItemDTO,
  OrderDTO,
  RefundDTO,
} from "@/types";
import type { AdminAnalyticsDTO } from "@/services/analytics.service";
import { formatCurrency, formatDateTime } from "@/lib/utils/format";
import { ORDER_STATUS_META } from "@/lib/utils/order-status";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";
import { StatusBadge, VegIndicator } from "@/components/ui/Badge";
import { ConfirmDialog, Modal } from "@/components/ui/Modal";
import { PaginationControls } from "@/components/ui/PaginationControls";
import { AdminCharts } from "@/components/dashboard/admin/AdminCharts";

type AdminTab =
  | "overview"
  | "orders"
  | "menu"
  | "categories"
  | "students"
  | "payments"
  | "analytics"
  | "settings";

const ADMIN_TAB_ORDER: AdminTab[] = [
  "overview",
  "orders",
  "menu",
  "categories",
  "students",
  "payments",
  "analytics",
  "settings",
];

const TABLE_PAGE_SIZE = 10;

export interface StudentRowDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

export interface PaymentRowDTO {
  id: string;
  orderId: string;
  orderNumber: string;
  internalRef?: string | null;
  studentName: string;
  studentEmail: string;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  paymentMethod?: string | null;
  transactionReference?: string | null;
  amount: number;
  status: string;
  signatureVerified: boolean;
  paidAt?: string | null;
  createdAt: string;
  refunds?: RefundDTO[];
}

export function AdminDashboardClient({
  initialAnalytics,
  initialOrders,
  initialOrdersTotal,
  initialOrdersTotalPages,
  initialFoods,
  initialCategories,
  initialStudents,
  initialPayments,
  initialSettings,
}: {
  initialAnalytics: AdminAnalyticsDTO;
  initialOrders: OrderDTO[];
  initialOrdersTotal?: number;
  initialOrdersTotalPages?: number;
  initialFoods: FoodItemDTO[];
  initialCategories: CategoryDTO[];
  initialStudents: StudentRowDTO[];
  initialPayments: PaymentRowDTO[];
  initialSettings: CanteenSettingsDTO;
}) {
  const { logout, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [analytics, setAnalytics] = useState(initialAnalytics);
  const [analyticsDays, setAnalyticsDays] = useState(14);
  const [orders, setOrders] = useState(initialOrders);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersTotal, setOrdersTotal] = useState(
    initialOrdersTotal ?? initialOrders.length
  );
  const [ordersTotalPages, setOrdersTotalPages] = useState(
    initialOrdersTotalPages ?? 1
  );
  const [foods, setFoods] = useState(initialFoods);
  const [menuPage, setMenuPage] = useState(1);
  const [categories, setCategories] = useState(initialCategories);
  const [students, setStudents] = useState(initialStudents);
  const [studentsPage, setStudentsPage] = useState(1);
  const [payments, setPayments] = useState(initialPayments);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [settings, setSettings] = useState(initialSettings);

  // Filters
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>("ALL");
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [menuSearch, setMenuSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  // Modals
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [rejectTarget, setRejectTarget] = useState<OrderDTO | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [deleteOrderTarget, setDeleteOrderTarget] = useState<OrderDTO | null>(
    null
  );
  const [updatingOrder, setUpdatingOrder] = useState(false);

  const [editingPriceId, setEditingPriceId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState("");
  const [savingPrice, setSavingPrice] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);

  const [foodModalOpen, setFoodModalOpen] = useState(false);
  const [editingFood, setEditingFood] = useState<FoodItemDTO | null>(null);
  const [foodForm, setFoodForm] = useState({
    name: "",
    description: "",
    price: "",
    image: "/images/food/masala-dosa.jpg",
    categoryId: initialCategories[0]?.id ?? "",
    isVeg: true,
    allergens: "",
    ingredients: "",
    isAvailable: true,
    isFeatured: false,
    preparationTime: "10",
  });
  const [savingFood, setSavingFood] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deleteFoodTarget, setDeleteFoodTarget] = useState<FoodItemDTO | null>(
    null
  );

  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryDTO | null>(
    null
  );
  const [catForm, setCatForm] = useState({
    name: "",
    description: "",
    image: "",
    isActive: true,
    sortOrder: "0",
  });
  const [savingCategory, setSavingCategory] = useState(false);
  const [deleteCategoryTarget, setDeleteCategoryTarget] =
    useState<CategoryDTO | null>(null);

  const [pickupSlotsText, setPickupSlotsText] = useState(
    initialSettings.pickupSlots.join("\n")
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);

  const [refundTarget, setRefundTarget] = useState<PaymentRowDTO | null>(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("");
  const [issuingRefund, setIssuingRefund] = useState(false);

  const refreshAnalytics = useCallback(async (days = analyticsDays) => {
    const res = await fetch(`/api/admin/analytics?days=${days}`, {
      cache: "no-store",
    });
    const json = await res.json();
    if (json.success) setAnalytics(json.data);
  }, [analyticsDays]);

  const refreshOrders = useCallback(
    async (targetPage = ordersPage) => {
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("limit", String(TABLE_PAGE_SIZE));
      if (orderStatusFilter !== "ALL") params.set("status", orderStatusFilter);
      if (orderSearch.trim()) params.set("search", orderSearch.trim());
      if (orderDateFrom) params.set("dateFrom", orderDateFrom);
      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success) {
        setOrders(json.data.orders);
        setOrdersPage(json.data.page ?? targetPage);
        setOrdersTotal(json.data.total ?? json.data.orders.length);
        setOrdersTotalPages(json.data.totalPages ?? 1);
      }
    },
    [orderStatusFilter, orderSearch, orderDateFrom, ordersPage]
  );

  const refreshFoodsAndCategories = useCallback(async () => {
    const [fRes, cRes] = await Promise.all([
      fetch("/api/admin/food", { cache: "no-store" }),
      fetch("/api/admin/categories", { cache: "no-store" }),
    ]);
    const [fJson, cJson] = await Promise.all([fRes.json(), cRes.json()]);
    if (fJson.success) setFoods(fJson.data.items);
    if (cJson.success) setCategories(cJson.data.categories);
  }, []);

  const refreshAll = async () => {
    setRefreshingAll(true);
    try {
      await Promise.all([
        refreshAnalytics(),
        refreshOrders(),
        refreshFoodsAndCategories(),
        fetch("/api/admin/students", { cache: "no-store" })
          .then((r) => r.json())
          .then((j) => j.success && setStudents(j.data.students)),
        fetch("/api/admin/payments", { cache: "no-store" })
          .then((r) => r.json())
          .then((j) => j.success && setPayments(j.data.payments)),
      ]);
      showToast("Dashboard data synced", "info");
    } finally {
      setRefreshingAll(false);
    }
  };

  // Order Status Mutation
  const handleOrderStatusChange = async (
    orderId: string,
    nextStatus: OrderStatus,
    reason?: string
  ) => {
    setUpdatingOrder(true);
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderStatus: nextStatus,
          rejectionReason: reason,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to update order", "error");
        return;
      }
      showToast(`Order updated to ${nextStatus}`, "success");
      setRejectTarget(null);
      setRejectReason("");
      if (selectedOrder?.id === orderId) {
        setSelectedOrder(json.data.order);
      }
      await Promise.all([refreshOrders(), refreshAnalytics()]);
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleDeleteOrder = async () => {
    if (!deleteOrderTarget) return;
    setUpdatingOrder(true);
    try {
      const res = await fetch(`/api/admin/orders/${deleteOrderTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not delete order", "error");
        return;
      }
      showToast(
        `Order ${deleteOrderTarget.orderNumber} deleted`,
        "info"
      );
      if (selectedOrder?.id === deleteOrderTarget.id) {
        setSelectedOrder(null);
      }
      setDeleteOrderTarget(null);
      await Promise.all([
        refreshOrders(),
        refreshAnalytics(),
        fetch("/api/admin/payments", { cache: "no-store" })
          .then((r) => r.json())
          .then((j) => j.success && setPayments(j.data.payments)),
      ]);
    } finally {
      setUpdatingOrder(false);
    }
  };

  const handleQuickSavePrice = async (food: FoodItemDTO) => {
    const parsedPrice = Number(editingPriceValue);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      showToast("Enter a valid positive price", "error");
      return;
    }
    setSavingPrice(true);
    try {
      const res = await fetch(`/api/admin/food/${food.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price: parsedPrice }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to update price", "error");
        return;
      }
      setEditingPriceId(null);
      showToast(`${food.name} price updated`, "success");
      await Promise.all([refreshFoodsAndCategories(), refreshAnalytics()]);
    } finally {
      setSavingPrice(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showToast("New passwords do not match", "error");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("/api/profile/password", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not update password", "error");
        return;
      }
      setPasswordForm({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      showToast("Admin password updated successfully", "success");
    } finally {
      setSavingPassword(false);
    }
  };

  // Menu CRUD
  const openCreateFood = () => {
    setEditingFood(null);
    setFoodForm({
      name: "",
      description: "",
      price: "",
      image: "/images/food/masala-dosa.jpg",
      categoryId: categories[0]?.id ?? "",
      isVeg: true,
      allergens: "",
      ingredients: "",
      isAvailable: true,
      isFeatured: false,
      preparationTime: "10",
    });
    setFoodModalOpen(true);
  };

  const openEditFood = (food: FoodItemDTO) => {
    setEditingFood(food);
    setFoodForm({
      name: food.name,
      description: food.description,
      price: String(food.price),
      image: food.image,
      categoryId: food.categoryId,
      isVeg: food.isVeg,
      allergens: food.allergens ?? "",
      ingredients: food.ingredients ?? "",
      isAvailable: food.isAvailable,
      isFeatured: food.isFeatured,
      preparationTime: String(food.preparationTime),
    });
    setFoodModalOpen(true);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Image upload failed", "error");
        return;
      }
      setFoodForm((prev) => ({ ...prev, image: json.data.url }));
      showToast("Image uploaded!", "success");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveFood = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingFood(true);
    try {
      const payload = {
        ...foodForm,
        price: Number(foodForm.price),
        preparationTime: Number(foodForm.preparationTime),
      };
      const url = editingFood
        ? `/api/admin/food/${editingFood.id}`
        : "/api/admin/food";
      const method = editingFood ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Could not save food item", "error");
        return;
      }
      showToast(
        editingFood ? "Menu item updated" : "Menu item created",
        "success"
      );
      setFoodModalOpen(false);
      await Promise.all([refreshFoodsAndCategories(), refreshAnalytics()]);
    } finally {
      setSavingFood(false);
    }
  };

  const handleToggleFoodField = async (
    food: FoodItemDTO,
    field: "isAvailable" | "isFeatured"
  ) => {
    const res = await fetch(`/api/admin/food/${food.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: !food[field] }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      await Promise.all([refreshFoodsAndCategories(), refreshAnalytics()]);
      showToast("Item updated", "success");
    }
  };

  const handleDeleteFood = async () => {
    if (!deleteFoodTarget) return;
    const res = await fetch(`/api/admin/food/${deleteFoodTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      showToast(json.error || "Could not delete item", "error");
    } else {
      showToast("Menu item deleted", "info");
      setDeleteFoodTarget(null);
      await Promise.all([refreshFoodsAndCategories(), refreshAnalytics()]);
    }
  };

  // Category CRUD
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCategory(true);
    try {
      const url = editingCategory
        ? `/api/admin/categories/${editingCategory.id}`
        : "/api/admin/categories";
      const method = editingCategory ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...catForm,
          sortOrder: Number(catForm.sortOrder),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to save category", "error");
        return;
      }
      showToast("Category saved", "success");
      setCategoryModalOpen(false);
      await refreshFoodsAndCategories();
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategoryTarget) return;
    const res = await fetch(`/api/admin/categories/${deleteCategoryTarget.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
      showToast(json.error || "Could not delete category", "error");
    } else {
      showToast("Category deleted", "info");
      setDeleteCategoryTarget(null);
      await refreshFoodsAndCategories();
    }
  };

  // Student Activation Toggle
  const handleToggleStudent = async (student: StudentRowDTO) => {
    const res = await fetch(`/api/admin/students/${student.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !student.isActive }),
    });
    const json = await res.json();
    if (res.ok && json.success) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === student.id ? { ...s, isActive: !s.isActive } : s
        )
      );
      showToast(
        `Student account ${!student.isActive ? "activated" : "deactivated"}`,
        "info"
      );
    }
  };

  // Canteen Settings Save
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const slots = pickupSlotsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...settings,
          pickupSlots: slots,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        showToast(json.error || "Failed to update settings", "error");
        return;
      }
      setSettings(json.data.settings);
      showToast("Canteen settings saved!", "success");
    } finally {
      setSavingSettings(false);
    }
  };

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "orders", label: "Orders", icon: ClipboardList },
    { id: "menu", label: "Menu Management", icon: Utensils },
    { id: "categories", label: "Categories", icon: FolderTree },
    { id: "students", label: "Students", icon: Users },
    { id: "payments", label: "Payments", icon: CreditCard },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const filteredFoods = foods.filter(
    (f) =>
      f.name.toLowerCase().includes(menuSearch.toLowerCase()) ||
      (f.category?.name ?? "").toLowerCase().includes(menuSearch.toLowerCase())
  );
  const menuTotalPages = Math.max(
    1,
    Math.ceil(filteredFoods.length / TABLE_PAGE_SIZE)
  );
  const safeMenuPage = Math.min(menuPage, menuTotalPages);
  const paginatedFoods = filteredFoods.slice(
    (safeMenuPage - 1) * TABLE_PAGE_SIZE,
    safeMenuPage * TABLE_PAGE_SIZE
  );

  const filteredStudents = students.filter(
    (s) =>
      s.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
      s.email.toLowerCase().includes(studentSearch.toLowerCase())
  );
  const studentsTotalPages = Math.max(
    1,
    Math.ceil(filteredStudents.length / TABLE_PAGE_SIZE)
  );
  const safeStudentsPage = Math.min(studentsPage, studentsTotalPages);
  const paginatedStudents = filteredStudents.slice(
    (safeStudentsPage - 1) * TABLE_PAGE_SIZE,
    safeStudentsPage * TABLE_PAGE_SIZE
  );

  const paymentsTotalPages = Math.max(
    1,
    Math.ceil(payments.length / TABLE_PAGE_SIZE)
  );
  const safePaymentsPage = Math.min(paymentsPage, paymentsTotalPages);
  const paginatedPayments = payments.slice(
    (safePaymentsPage - 1) * TABLE_PAGE_SIZE,
    safePaymentsPage * TABLE_PAGE_SIZE
  );

  const activeTabIdx = ADMIN_TAB_ORDER.indexOf(activeTab);

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-56 bg-[#171717] text-white p-4 lg:p-5 flex flex-col shrink-0">
        <Link href="/" className="flex items-center gap-2.5 mb-7 px-1">
          <div className="w-9 h-9 rounded-xl bg-[#FFD43B] flex items-center justify-center">
            <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
          </div>
          <div>
            <span className="font-extrabold text-base text-white block leading-none">
              CampusBite
            </span>
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#FFD43B]">
              Admin Console
            </span>
          </div>
        </Link>

        <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.label}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-[#FFD43B] text-[#171717]"
                    : "text-neutral-300 hover:bg-neutral-800 hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.id === "orders" && analytics.summary.pendingOrders > 0 && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                      active
                        ? "bg-[#171717] text-[#FFD43B]"
                        : "bg-[#FFD43B] text-[#171717]"
                    }`}
                  >
                    {analytics.summary.pendingOrders}
                  </span>
                )}
              </button>
            );
          })}

          <Link
            href="/kitchen"
            className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-neutral-300 hover:bg-neutral-800 hover:text-[#FFD43B] whitespace-nowrap transition"
          >
            <ChefHat className="w-4 h-4 shrink-0" />
            Kitchen Board ↗
          </Link>
        </nav>

        <div className="hidden lg:block pt-4 mt-4 border-t border-neutral-800 space-y-1">
          <Link
            href="/"
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-neutral-300 hover:bg-neutral-800 hover:text-white transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Website
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-400 hover:bg-neutral-800 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171717] capitalize truncate">
              {activeTab === "menu"
                ? "Menu Management"
                : `${activeTab} Dashboard`}
            </h1>
            <p className="text-sm text-[#777777] mt-0.5 truncate">
              {settings.canteenName} •{" "}
              {settings.isOpen ? "Accepting Orders" : "Closed"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeTabIdx > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab(ADMIN_TAB_ORDER[activeTabIdx - 1])}
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </Button>
            )}
            {activeTabIdx < ADMIN_TAB_ORDER.length - 1 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab(ADMIN_TAB_ORDER[activeTabIdx + 1])}
              >
                Next
                <ArrowRight className="w-4 h-4" />
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              loading={refreshingAll}
              onClick={() => void refreshAll()}
            >
              <RefreshCw className="w-4 h-4" />
              Sync Data
            </Button>
            <Button size="sm" onClick={openCreateFood}>
              <Plus className="w-4 h-4" />
              Add Dish
            </Button>
          </div>
        </div>

        {/* OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-4">
              {[
                {
                  label: "Today's Revenue",
                  value: formatCurrency(analytics.summary.todayRevenue),
                },
                {
                  label: "Total Orders",
                  value: String(analytics.summary.totalOrders),
                },
                {
                  label: "Pending / Active",
                  value: String(analytics.summary.pendingOrders),
                },
                {
                  label: "Completed",
                  value: String(analytics.summary.completedOrders),
                },
                {
                  label: "Active Dishes",
                  value: String(analytics.summary.activeMenuItems),
                },
                {
                  label: "Avg Order Value",
                  value: formatCurrency(analytics.summary.averageOrderValue),
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white rounded-3xl border border-[#ECECE6] p-5"
                >
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#777777]">
                    {kpi.label}
                  </p>
                  <p className="text-2xl font-extrabold text-[#171717] mt-2">
                    {kpi.value}
                  </p>
                </div>
              ))}
            </div>

            <AdminCharts analytics={analytics} />

            {/* Recent Orders Snapshot */}
            <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-bold text-lg text-[#171717]">
                  Recent Orders
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-bold text-[#171717] hover:underline cursor-pointer"
                >
                  Manage all orders →
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-xs uppercase text-[#777777] border-b border-[#ECECE6]">
                    <tr>
                      <th className="text-left py-2.5 pr-4">Order</th>
                      <th className="text-left py-2.5 pr-4">Student</th>
                      <th className="text-left py-2.5 pr-4">Amount</th>
                      <th className="text-left py-2.5 pr-4">Status</th>
                      <th className="text-left py-2.5 pr-4">Date</th>
                      <th className="text-right py-2.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0E8]">
                    {orders.slice(0, 6).map((o) => (
                      <tr key={o.id}>
                        <td className="py-3 pr-4 font-mono font-bold">
                          {o.orderNumber}
                        </td>
                        <td className="py-3 pr-4">{o.user?.name}</td>
                        <td className="py-3 pr-4 font-semibold">
                          {formatCurrency(o.totalAmount)}
                        </td>
                        <td className="py-3 pr-4">
                          <StatusBadge
                            label={ORDER_STATUS_META[o.orderStatus].label}
                            className={ORDER_STATUS_META[o.orderStatus].badgeBg}
                          />
                        </td>
                        <td className="py-3 pr-4 text-xs text-[#777777]">
                          {formatDateTime(o.createdAt)}
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setSelectedOrder(o)}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ORDERS MANAGEMENT */}
        {activeTab === "orders" && (
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-[#ECECE6] p-4 flex flex-wrap gap-3 items-center">
              <div className="relative flex-1 min-w-52">
                <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order # or student..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E5E5DC] text-sm font-medium"
              >
                <option value="ALL">All Statuses</option>
                <option value="PAYMENT_PENDING">Payment Pending (QR)</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PREPARING">Preparing</option>
                <option value="READY_FOR_PICKUP">Ready for Pickup</option>
                <option value="COMPLETED">Completed</option>
                <option value="CANCELLED">Cancelled</option>
                <option value="REJECTED">Rejected</option>
              </select>
              <input
                type="date"
                value={orderDateFrom}
                onChange={(e) => setOrderDateFrom(e.target.value)}
                className="h-10 px-3 rounded-xl border border-[#E5E5DC] text-sm"
              />
              <Button
                size="sm"
                variant="dark"
                onClick={() => void refreshOrders(1)}
              >
                Apply Filters
              </Button>
            </div>

            <div className="bg-white rounded-3xl border border-[#ECECE6] overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#777777]">
                  No orders match the current filters.
                </div>
              ) : (
                <>
                  {/* Mobile stacked cards */}
                  <div className="md:hidden divide-y divide-[#F0F0E8]">
                    {orders.map((order) => {
                      const meta = ORDER_STATUS_META[order.orderStatus];
                      return (
                        <div key={order.id} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-mono font-bold text-sm text-[#171717]">
                                {order.orderNumber}
                              </p>
                              <p className="text-xs text-[#777777]">
                                {formatDateTime(order.createdAt)} • {order.pickupTime}
                              </p>
                            </div>
                            <StatusBadge
                              label={meta.label}
                              className={meta.badgeBg}
                            />
                          </div>
                          <div className="text-xs text-[#555555]">
                            <p className="font-semibold text-[#171717]">
                              {order.user?.name} ({order.user?.email})
                            </p>
                            <p className="mt-0.5">
                              {order.items
                                .map((i) => `${i.quantity}× ${i.itemName}`)
                                .join(", ")}
                            </p>
                          </div>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-bold text-[#171717]">
                              {formatCurrency(order.totalAmount)}
                            </span>
                            <span className="text-xs text-[#777777]">
                              {order.paymentMethod} • {order.paymentStatus}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedOrder(order)}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View
                            </Button>
                            {(order.orderStatus === "PENDING" ||
                              order.orderStatus === "PAYMENT_PENDING") && (
                              <>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={updatingOrder}
                                  onClick={() =>
                                    void handleOrderStatusChange(
                                      order.id,
                                      "CONFIRMED"
                                    )
                                  }
                                >
                                  Accept
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  disabled={updatingOrder}
                                  onClick={() => setRejectTarget(order)}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                            {order.orderStatus === "CONFIRMED" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={updatingOrder}
                                onClick={() =>
                                  void handleOrderStatusChange(
                                    order.id,
                                    "PREPARING"
                                  )
                                }
                              >
                                Prepare
                              </Button>
                            )}
                            {order.orderStatus === "PREPARING" && (
                              <Button
                                size="sm"
                                variant="dark"
                                disabled={updatingOrder}
                                onClick={() =>
                                  void handleOrderStatusChange(
                                    order.id,
                                    "READY_FOR_PICKUP"
                                  )
                                }
                              >
                                Ready
                              </Button>
                            )}
                            {order.orderStatus === "READY_FOR_PICKUP" && (
                              <Button
                                size="sm"
                                variant="secondary"
                                disabled={updatingOrder}
                                onClick={() =>
                                  void handleOrderStatusChange(
                                    order.id,
                                    "COMPLETED"
                                  )
                                }
                              >
                                Complete
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={updatingOrder}
                              onClick={() => setDeleteOrderTarget(order)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop aligned single-view table (no horizontal trackpad scroll) */}
                  <div className="hidden md:block">
                    <table className="w-full text-sm table-auto">
                      <thead className="bg-[#FAFAF7] text-xs uppercase text-[#777777] border-b border-[#ECECE6]">
                        <tr>
                          <th className="text-left px-4 py-3.5">Order</th>
                          <th className="text-left px-3 py-3.5">Student &amp; Items</th>
                          <th className="text-left px-3 py-3.5">Total / Payment</th>
                          <th className="text-left px-3 py-3.5">Status</th>
                          <th className="text-right px-4 py-3.5">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0F0E8]">
                        {orders.map((order) => {
                          const meta = ORDER_STATUS_META[order.orderStatus];
                          return (
                            <tr
                              key={order.id}
                              className="hover:bg-[#FAFAF7]/60 align-top"
                            >
                              <td className="px-4 py-3">
                                <p className="font-mono font-bold text-[#171717]">
                                  {order.orderNumber}
                                </p>
                                <p className="text-[11px] text-[#777777] mt-0.5">
                                  {formatDateTime(order.createdAt)}
                                </p>
                                <p className="text-[11px] font-medium text-[#555555]">
                                  {order.pickupTime}
                                </p>
                              </td>
                              <td className="px-3 py-3 max-w-[260px]">
                                <p className="font-semibold text-[#171717] truncate">
                                  {order.user?.name}
                                </p>
                                <p className="text-xs text-[#555555] line-clamp-2 mt-0.5">
                                  {order.items
                                    .map((i) => `${i.quantity}× ${i.itemName}`)
                                    .join(", ")}
                                </p>
                              </td>
                              <td className="px-3 py-3">
                                <p className="font-bold text-[#171717]">
                                  {formatCurrency(order.totalAmount)}
                                </p>
                                <p className="text-xs text-[#777777]">
                                  {order.paymentMethod} • {order.paymentStatus}
                                </p>
                              </td>
                              <td className="px-3 py-3">
                                <StatusBadge
                                  label={meta.label}
                                  className={meta.badgeBg}
                                />
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap justify-end gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setSelectedOrder(order)}
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    View
                                  </Button>
                                  {(order.orderStatus === "PENDING" ||
                                    order.orderStatus === "PAYMENT_PENDING") && (
                                    <>
                                      <Button
                                        size="sm"
                                        variant="primary"
                                        disabled={updatingOrder}
                                        onClick={() =>
                                          void handleOrderStatusChange(
                                            order.id,
                                            "CONFIRMED"
                                          )
                                        }
                                      >
                                        Accept
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="danger"
                                        disabled={updatingOrder}
                                        onClick={() => setRejectTarget(order)}
                                      >
                                        Reject
                                      </Button>
                                    </>
                                  )}
                                  {order.orderStatus === "CONFIRMED" && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      disabled={updatingOrder}
                                      onClick={() =>
                                        void handleOrderStatusChange(
                                          order.id,
                                          "PREPARING"
                                        )
                                      }
                                    >
                                      Prepare
                                    </Button>
                                  )}
                                  {order.orderStatus === "PREPARING" && (
                                    <Button
                                      size="sm"
                                      variant="dark"
                                      disabled={updatingOrder}
                                      onClick={() =>
                                        void handleOrderStatusChange(
                                          order.id,
                                          "READY_FOR_PICKUP"
                                        )
                                      }
                                    >
                                      Ready
                                    </Button>
                                  )}
                                  {order.orderStatus === "READY_FOR_PICKUP" && (
                                    <Button
                                      size="sm"
                                      variant="secondary"
                                      disabled={updatingOrder}
                                      onClick={() =>
                                        void handleOrderStatusChange(
                                          order.id,
                                          "COMPLETED"
                                        )
                                      }
                                    >
                                      Complete
                                    </Button>
                                  )}
                                  {(order.orderStatus === "CONFIRMED" ||
                                    order.orderStatus === "PREPARING") && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      disabled={updatingOrder}
                                      onClick={() =>
                                        void handleOrderStatusChange(
                                          order.id,
                                          "CANCELLED"
                                        )
                                      }
                                    >
                                      Cancel
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="danger"
                                    disabled={updatingOrder}
                                    aria-label={`Delete order ${order.orderNumber}`}
                                    onClick={() => setDeleteOrderTarget(order)}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    Delete
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <PaginationControls
                page={ordersPage}
                totalPages={ordersTotalPages}
                totalItems={ordersTotal}
                itemLabel="orders"
                onPageChange={(nextPage) => void refreshOrders(nextPage)}
              />
            </div>
          </div>
        )}

        {/* MENU MANAGEMENT */}
        {activeTab === "menu" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-48 max-w-md">
                <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={menuSearch}
                  onChange={(e) => {
                    setMenuSearch(e.target.value);
                    setMenuPage(1);
                  }}
                  placeholder="Search menu items..."
                  className="w-full h-10 pl-10 pr-3 rounded-xl bg-white border border-[#E5E5DC] text-sm"
                />
              </div>
              <Button onClick={openCreateFood}>
                <Plus className="w-4 h-4" />
                New Food Item
              </Button>
            </div>

            <div className="bg-white rounded-3xl border border-[#ECECE6] overflow-hidden">
              {/* Mobile dish cards */}
              <div className="md:hidden divide-y divide-[#F0F0E8]">
                {paginatedFoods.map((food) => (
                  <div key={food.id} className="p-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={food.image}
                        alt={food.name}
                        className="w-12 h-12 rounded-xl object-cover bg-[#FAFAF7] shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <VegIndicator isVeg={food.isVeg} />
                          <span className="font-bold text-[#171717] truncate">
                            {food.name}
                          </span>
                        </div>
                        <p className="text-xs text-[#777777]">
                          {food.category?.name} • {food.preparationTime} mins
                        </p>
                      </div>
                      <span className="font-bold text-sm text-[#171717]">
                        {formatCurrency(food.price)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleFoodField(food, "isAvailable")
                        }
                        className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                          food.isAvailable
                            ? "bg-emerald-50 text-[#16A34A] border border-emerald-200"
                            : "bg-red-50 text-[#DC2626] border border-red-200"
                        }`}
                      >
                        {food.isAvailable ? "In Stock" : "Sold Out"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleToggleFoodField(food, "isFeatured")
                        }
                        className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                          food.isFeatured
                            ? "bg-[#FFD43B] text-[#171717]"
                            : "bg-[#FAFAF7] text-[#777777] border border-[#E5E5DC]"
                        }`}
                      >
                        {food.isFeatured ? "Featured" : "Standard"}
                      </button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => openEditFood(food)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => setDeleteFoodTarget(food)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop aligned table */}
              <div className="hidden md:block">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAFAF7] text-xs uppercase text-[#777777] border-b border-[#ECECE6]">
                    <tr>
                      <th className="text-left px-4 py-3.5">Dish</th>
                      <th className="text-left px-3 py-3.5">Category</th>
                      <th className="text-left px-3 py-3.5">Price</th>
                      <th className="text-left px-3 py-3.5">Available</th>
                      <th className="text-left px-3 py-3.5">Featured</th>
                      <th className="text-right px-4 py-3.5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0E8]">
                    {paginatedFoods.map((food) => (
                      <tr key={food.id}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={food.image}
                              alt={food.name}
                              className="w-11 h-11 rounded-xl object-cover bg-[#FAFAF7] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <VegIndicator isVeg={food.isVeg} />
                                <span className="font-bold text-[#171717] truncate">
                                  {food.name}
                                </span>
                              </div>
                              <p className="text-xs text-[#777777]">
                                {food.preparationTime} mins prep
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-[#555555]">
                          {food.category?.name}
                        </td>
                        <td className="px-3 py-3 font-bold">
                          {editingPriceId === food.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                step="0.5"
                                min="1"
                                aria-label={`Edit price for ${food.name}`}
                                value={editingPriceValue}
                                onChange={(e) =>
                                  setEditingPriceValue(e.target.value)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void handleQuickSavePrice(food);
                                  } else if (e.key === "Escape") {
                                    setEditingPriceId(null);
                                  }
                                }}
                                className="w-20 h-8 px-2 rounded-lg border border-[#E5E5DC] text-xs font-bold bg-white"
                              />
                              <button
                                type="button"
                                disabled={savingPrice}
                                aria-label={`Save price for ${food.name}`}
                                onClick={() => void handleQuickSavePrice(food)}
                                className="p-1.5 rounded-lg bg-[#16A34A] text-white hover:opacity-90 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="Cancel price edit"
                                onClick={() => setEditingPriceId(null)}
                                className="p-1.5 rounded-lg border border-[#E5E5DC] text-[#555555] hover:bg-[#FAFAF7] cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              title="Click to edit price"
                              onClick={() => {
                                setEditingPriceId(food.id);
                                setEditingPriceValue(String(food.price));
                              }}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg hover:bg-[#FFF3BF]/70 transition cursor-pointer"
                            >
                              <span>{formatCurrency(food.price)}</span>
                              <Pencil className="w-3 h-3 text-[#777777]" />
                            </button>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleFoodField(food, "isAvailable")
                            }
                            className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                              food.isAvailable
                                ? "bg-emerald-50 text-[#16A34A] border border-emerald-200"
                                : "bg-red-50 text-[#DC2626] border border-red-200"
                            }`}
                          >
                            {food.isAvailable ? "In Stock" : "Sold Out"}
                          </button>
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleFoodField(food, "isFeatured")
                            }
                            className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                              food.isFeatured
                                ? "bg-[#FFD43B] text-[#171717]"
                                : "bg-[#FAFAF7] text-[#777777] border border-[#E5E5DC]"
                            }`}
                          >
                            {food.isFeatured ? "Featured" : "Standard"}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => openEditFood(food)}
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() => setDeleteFoodTarget(food)}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={safeMenuPage}
                totalPages={menuTotalPages}
                totalItems={filteredFoods.length}
                itemLabel="dishes"
                onPageChange={setMenuPage}
              />
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {activeTab === "categories" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button
                onClick={() => {
                  setEditingCategory(null);
                  setCatForm({
                    name: "",
                    description: "",
                    image: "",
                    isActive: true,
                    sortOrder: "0",
                  });
                  setCategoryModalOpen(true);
                }}
              >
                <Plus className="w-4 h-4" />
                Add Category
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="bg-white rounded-3xl border border-[#ECECE6] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-base text-[#171717]">
                        {cat.name}
                      </h3>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          cat.isActive
                            ? "bg-emerald-50 text-[#16A34A]"
                            : "bg-neutral-100 text-[#777777]"
                        }`}
                      >
                        {cat.isActive ? "Active" : "Hidden"}
                      </span>
                    </div>
                    <p className="text-xs text-[#777777] mt-1">
                      {cat.description || "No description"}
                    </p>
                    <p className="text-xs font-semibold text-[#171717] mt-2">
                      {cat._count?.foodItems ?? 0} linked menu items
                    </p>
                  </div>
                  <div className="flex gap-2 pt-2 border-t border-[#F0F0E8]">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setEditingCategory(cat);
                        setCatForm({
                          name: cat.name,
                          description: cat.description ?? "",
                          image: cat.image ?? "",
                          isActive: cat.isActive,
                          sortOrder: String(cat.sortOrder),
                        });
                        setCategoryModalOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setDeleteCategoryTarget(cat)}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* STUDENTS */}
        {activeTab === "students" && (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={studentSearch}
                onChange={(e) => {
                  setStudentSearch(e.target.value);
                  setStudentsPage(1);
                }}
                placeholder="Search student name or email..."
                className="w-full h-10 pl-10 pr-3 rounded-xl bg-white border border-[#E5E5DC] text-sm"
              />
            </div>

            <div className="bg-white rounded-3xl border border-[#ECECE6] overflow-hidden">
              {/* Mobile student cards */}
              <div className="md:hidden divide-y divide-[#F0F0E8]">
                {paginatedStudents.map((s) => (
                  <div key={s.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#171717] truncate">
                          {s.name}
                        </p>
                        <p className="text-xs text-[#777777] truncate">
                          {s.email}
                        </p>
                      </div>
                      <StatusBadge
                        label={s.isActive ? "Active" : "Suspended"}
                        className={
                          s.isActive
                            ? "bg-emerald-50 text-[#16A34A] border-emerald-200"
                            : "bg-red-50 text-[#DC2626] border-red-200"
                        }
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#555555]">
                      <span>
                        {s.orderCount} orders • {formatCurrency(s.totalSpent)}
                      </span>
                      <Button
                        size="sm"
                        variant={s.isActive ? "outline" : "primary"}
                        onClick={() => void handleToggleStudent(s)}
                      >
                        {s.isActive ? "Suspend" : "Activate"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden md:block">
                <table className="w-full text-sm">
                  <thead className="bg-[#FAFAF7] text-xs uppercase text-[#777777] border-b border-[#ECECE6]">
                    <tr>
                      <th className="text-left px-4 py-3.5">Student</th>
                      <th className="text-left px-3 py-3.5">Phone</th>
                      <th className="text-left px-3 py-3.5">Orders</th>
                      <th className="text-left px-3 py-3.5">Total Spent</th>
                      <th className="text-left px-3 py-3.5">Status</th>
                      <th className="text-right px-4 py-3.5">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F0E8]">
                    {paginatedStudents.map((s) => (
                      <tr key={s.id}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#171717]">{s.name}</p>
                          <p className="text-xs text-[#777777]">{s.email}</p>
                        </td>
                        <td className="px-3 py-3 text-xs text-[#555555]">
                          {s.phone || "—"}
                        </td>
                        <td className="px-3 py-3 font-semibold">
                          {s.orderCount}
                        </td>
                        <td className="px-3 py-3 font-bold">
                          {formatCurrency(s.totalSpent)}
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge
                            label={s.isActive ? "Active" : "Suspended"}
                            className={
                              s.isActive
                                ? "bg-emerald-50 text-[#16A34A] border-emerald-200"
                                : "bg-red-50 text-[#DC2626] border-red-200"
                            }
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant={s.isActive ? "outline" : "primary"}
                            onClick={() => void handleToggleStudent(s)}
                          >
                            {s.isActive ? "Suspend" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={safeStudentsPage}
                totalPages={studentsTotalPages}
                totalItems={filteredStudents.length}
                itemLabel="students"
                onPageChange={setStudentsPage}
              />
            </div>
          </div>
        )}

        {/* PAYMENTS */}
        {activeTab === "payments" && (
          <div className="bg-white rounded-3xl border border-[#ECECE6] overflow-hidden">
            {payments.length === 0 ? (
              <div className="text-center py-12 text-sm text-[#777777]">
                No online payment transactions recorded yet.
              </div>
            ) : (
              <>
                {/* Mobile payment cards */}
                <div className="md:hidden divide-y divide-[#F0F0E8]">
                  {paginatedPayments.map((p) => {
                    const refundedTotal = (p.refunds ?? [])
                      .filter((r) => r.status !== "FAILED")
                      .reduce((sum, r) => sum + r.amount, 0);
                    const remainingRefundable = Math.max(
                      0,
                      Math.round((p.amount - refundedTotal) * 100) / 100
                    );
                    const canRefund =
                      ["PAID", "CAPTURED", "PARTIALLY_REFUNDED"].includes(
                        p.status
                      ) &&
                      Boolean(p.providerPaymentId) &&
                      remainingRefundable > 0;

                    return (
                      <div key={p.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-mono font-bold text-sm text-[#171717]">
                              {p.orderNumber}
                            </p>
                            <p className="text-xs text-[#777777]">
                              {p.studentName} • {formatDateTime(p.createdAt)}
                            </p>
                          </div>
                          <StatusBadge
                            label={p.status}
                            className={
                              p.status === "PAID" || p.status === "CAPTURED"
                                ? "bg-emerald-50 text-[#16A34A] border-emerald-200"
                                : p.status === "FAILED" || p.status === "EXPIRED"
                                ? "bg-red-50 text-[#DC2626] border-red-200"
                                : p.status === "REFUNDED" ||
                                  p.status === "PARTIALLY_REFUNDED"
                                ? "bg-blue-50 text-blue-800 border-blue-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                            }
                          />
                        </div>
                        <p className="font-mono text-[11px] text-[#555555] break-all">
                          {p.providerOrderId}
                          {p.providerPaymentId ? ` / ${p.providerPaymentId}` : ""}
                        </p>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-[#171717]">
                            {formatCurrency(p.amount)}
                            {refundedTotal > 0 && (
                              <span className="ml-2 text-xs font-semibold text-blue-700">
                                ({formatCurrency(refundedTotal)} refunded)
                              </span>
                            )}
                          </span>
                          {canRefund && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setRefundTarget(p);
                                setRefundAmount(String(remainingRefundable));
                                setRefundReason("");
                              }}
                            >
                              Refund
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop aligned table (5 compact columns, zero horizontal scroll) */}
                <div className="hidden md:block">
                  <table className="w-full text-sm">
                    <thead className="bg-[#FAFAF7] text-xs uppercase text-[#777777] border-b border-[#ECECE6]">
                      <tr>
                        <th className="text-left px-4 py-3.5">Order / Ref</th>
                        <th className="text-left px-3 py-3.5">Student</th>
                        <th className="text-left px-3 py-3.5">Gateway / UTR</th>
                        <th className="text-left px-3 py-3.5">Amount &amp; Status</th>
                        <th className="text-right px-4 py-3.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F0E8]">
                      {paginatedPayments.map((p) => {
                        const refundedTotal = (p.refunds ?? [])
                          .filter((r) => r.status !== "FAILED")
                          .reduce((sum, r) => sum + r.amount, 0);
                        const remainingRefundable = Math.max(
                          0,
                          Math.round((p.amount - refundedTotal) * 100) / 100
                        );
                        const canRefund =
                          ["PAID", "CAPTURED", "PARTIALLY_REFUNDED"].includes(
                            p.status
                          ) &&
                          Boolean(p.providerPaymentId) &&
                          remainingRefundable > 0;

                        return (
                          <tr key={p.id} className="align-top">
                            <td className="px-4 py-3 font-mono">
                              <span className="font-bold text-[#171717] block">
                                {p.orderNumber}
                              </span>
                              {p.internalRef && (
                                <span className="block text-[11px] text-[#777777]">
                                  {p.internalRef}
                                </span>
                              )}
                              <span className="block text-[11px] font-sans text-[#777777]">
                                {formatDateTime(p.createdAt)}
                              </span>
                            </td>
                            <td className="px-3 py-3 max-w-[180px]">
                              <p className="font-semibold text-[#171717] truncate">
                                {p.studentName}
                              </p>
                              <p className="text-xs text-[#777777] truncate">
                                {p.studentEmail}
                              </p>
                            </td>
                            <td className="px-3 py-3 font-mono text-xs max-w-[230px]">
                              <span className="font-semibold font-sans uppercase block text-[#171717]">
                                {p.paymentMethod || p.provider}
                              </span>
                              <span className="block break-all text-[11px] text-[#555555]">
                                {p.providerOrderId}
                              </span>
                              <span className="block break-all text-[11px] text-[#777777]">
                                {p.transactionReference ||
                                  p.providerPaymentId ||
                                  (p.signatureVerified ? "HMAC Verified" : "—")}
                              </span>
                            </td>
                            <td className="px-3 py-3">
                              <p className="font-bold text-[#171717] mb-1">
                                {formatCurrency(p.amount)}
                              </p>
                              <StatusBadge
                                label={p.status}
                                className={
                                  p.status === "PAID" || p.status === "CAPTURED"
                                    ? "bg-emerald-50 text-[#16A34A] border-emerald-200"
                                    : p.status === "FAILED" ||
                                      p.status === "EXPIRED"
                                    ? "bg-red-50 text-[#DC2626] border-red-200"
                                    : p.status === "REFUNDED" ||
                                      p.status === "PARTIALLY_REFUNDED"
                                    ? "bg-blue-50 text-blue-800 border-blue-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                                }
                              />
                              {refundedTotal > 0 && (
                                <p className="text-[11px] font-semibold text-blue-700 mt-1">
                                  {formatCurrency(refundedTotal)} refunded
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right">
                              {canRefund ? (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setRefundTarget(p);
                                    setRefundAmount(String(remainingRefundable));
                                    setRefundReason("");
                                  }}
                                >
                                  Refund
                                </Button>
                              ) : (
                                <span className="text-xs text-[#999999]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <PaginationControls
              page={safePaymentsPage}
              totalPages={paymentsTotalPages}
              totalItems={payments.length}
              itemLabel="payments"
              onPageChange={setPaymentsPage}
            />
          </div>
        )}

        {/* ANALYTICS */}
        {activeTab === "analytics" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-3xl border border-[#ECECE6] p-4">
              <div className="flex flex-wrap gap-6 px-2">
                <div>
                  <p className="text-xs text-[#777777]">Daily Revenue</p>
                  <p className="text-lg font-extrabold text-[#171717]">
                    {formatCurrency(analytics.summary.todayRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#777777]">Weekly Revenue</p>
                  <p className="text-lg font-extrabold text-[#171717]">
                    {formatCurrency(analytics.summary.weeklyRevenue)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[#777777]">Monthly Revenue</p>
                  <p className="text-lg font-extrabold text-[#171717]">
                    {formatCurrency(analytics.summary.monthlyRevenue)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {[7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setAnalyticsDays(d);
                      void refreshAnalytics(d);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      analyticsDays === d
                        ? "bg-[#FFD43B] text-[#171717]"
                        : "bg-[#FAFAF7] text-[#555555] border border-[#E5E5DC]"
                    }`}
                  >
                    Last {d} Days
                  </button>
                ))}
              </div>
            </div>

            <AdminCharts analytics={analytics} />

            {/* Payment Distribution */}
            <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
              <h3 className="font-bold text-base text-[#171717] mb-4">
                Payment Method Distribution
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {analytics.paymentDistribution.map((pm) => (
                  <div
                    key={pm.method}
                    className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] flex items-center justify-between"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#171717]">
                        {pm.method}
                      </p>
                      <p className="text-xs text-[#777777]">{pm.count} orders</p>
                    </div>
                    <p className="font-extrabold text-lg text-[#171717]">
                      {formatCurrency(pm.amount)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white rounded-3xl border border-[#ECECE6] p-6 sm:p-8 max-w-2xl space-y-5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Canteen Name
                </label>
                <input
                  type="text"
                  required
                  value={settings.canteenName}
                  onChange={(e) =>
                    setSettings({ ...settings, canteenName: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Opening Time
                </label>
                <input
                  type="time"
                  value={settings.openingTime}
                  onChange={(e) =>
                    setSettings({ ...settings, openingTime: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Closing Time
                </label>
                <input
                  type="time"
                  value={settings.closingTime}
                  onChange={(e) =>
                    setSettings({ ...settings, closingTime: e.target.value })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Tax Rate (%)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="30"
                  value={settings.taxRatePercent}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      taxRatePercent: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Platform Service Charge (₹)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="200"
                  value={settings.serviceChargeFlat}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      serviceChargeFlat: Number(e.target.value),
                    })
                  }
                  className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isOpen}
                  onChange={(e) =>
                    setSettings({ ...settings, isOpen: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#171717]"
                />
                Canteen is currently OPEN for student ordering
              </label>

              <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.allowCashPayment}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      allowCashPayment: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#171717]"
                />
                Allow Cash on Pickup payments
              </label>

              <label className="flex items-center gap-3 text-sm font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.isAnnouncementActive}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      isAnnouncementActive: e.target.checked,
                    })
                  }
                  className="w-4 h-4 accent-[#171717]"
                />
                Show top announcement banner on Home Page
              </label>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                Announcement Banner Text
              </label>
              <input
                type="text"
                value={settings.announcementText ?? ""}
                onChange={(e) =>
                  setSettings({ ...settings, announcementText: e.target.value })
                }
                className="w-full h-11 px-4 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                Pickup Slots (One per line)
              </label>
              <textarea
                rows={5}
                value={pickupSlotsText}
                onChange={(e) => setPickupSlotsText(e.target.value)}
                className="w-full rounded-xl border border-[#E5E5DC] p-3 text-sm font-mono"
              />
            </div>

            <Button type="submit" size="lg" loading={savingSettings}>
              Save Canteen Settings
            </Button>
          </form>
        )}

        {activeTab === "settings" && (
          <form
            onSubmit={handleChangePassword}
            className="bg-white rounded-3xl border border-[#ECECE6] p-6 sm:p-8 max-w-2xl space-y-4"
          >
            <div className="flex items-center gap-2.5 pb-2 border-b border-[#F0F0E8]">
              <KeyRound className="w-5 h-5 text-[#171717]" />
              <div>
                <h2 className="font-bold text-base text-[#171717]">
                  Admin Account Security
                </h2>
                <p className="text-xs text-[#777777]">
                  Rotate the Admin password anytime.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={passwordForm.currentPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      currentPassword: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.newPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      newPassword: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordForm.confirmPassword}
                  onChange={(e) =>
                    setPasswordForm({
                      ...passwordForm,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
                />
              </div>
            </div>
            <Button type="submit" variant="dark" loading={savingPassword}>
              Update Admin Password
            </Button>
          </form>
        )}
      </main>

      {/* Order Details Modal */}
      <Modal
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={`Order ${selectedOrder?.orderNumber ?? ""}`}
        description={
          selectedOrder
            ? `${selectedOrder.user?.name} • ${formatDateTime(
                selectedOrder.createdAt
              )}`
            : ""
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="p-4 rounded-2xl bg-[#FAFAF7] space-y-2">
              {selectedOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between">
                  <span>
                    {it.quantity}× {it.itemName}
                  </span>
                  <span className="font-bold">
                    {formatCurrency(it.totalPrice)}
                  </span>
                </div>
              ))}
              <div className="pt-2 border-t border-[#E5E5DC] space-y-1 text-xs text-[#555555]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatCurrency(selectedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tax</span>
                  <span>{formatCurrency(selectedOrder.tax)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span>{formatCurrency(selectedOrder.serviceCharge)}</span>
                </div>
                <div className="pt-1.5 border-t border-[#E5E5DC] flex justify-between font-extrabold text-sm text-[#171717]">
                  <span>Total</span>
                  <span>{formatCurrency(selectedOrder.totalAmount)}</span>
                </div>
              </div>
            </div>
            <p>
              <strong>Pickup Slot:</strong> {selectedOrder.pickupTime}
            </p>
            <p>
              <strong>Payment:</strong> {selectedOrder.paymentMethod} (
              {selectedOrder.paymentStatus})
            </p>
            {selectedOrder.specialInstructions && (
              <p>
                <strong>Instructions:</strong>{" "}
                {selectedOrder.specialInstructions}
              </p>
            )}
            {selectedOrder.rejectionReason && (
              <p className="text-[#DC2626]">
                <strong>Rejection Reason:</strong>{" "}
                {selectedOrder.rejectionReason}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#ECECE6]">
              {(selectedOrder.orderStatus === "PENDING" ||
                selectedOrder.orderStatus === "PAYMENT_PENDING") && (
                <>
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={updatingOrder}
                    onClick={() =>
                      void handleOrderStatusChange(
                        selectedOrder.id,
                        "CONFIRMED"
                      )
                    }
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    disabled={updatingOrder}
                    onClick={() => {
                      setRejectTarget(selectedOrder);
                      setSelectedOrder(null);
                    }}
                  >
                    Reject
                  </Button>
                </>
              )}
              <Button
                size="sm"
                variant="danger"
                disabled={updatingOrder}
                onClick={() => {
                  setDeleteOrderTarget(selectedOrder);
                  setSelectedOrder(null);
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Order
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Order Modal */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason("");
        }}
        title={`Reject Order ${rejectTarget?.orderNumber ?? ""}`}
        description="Provide a reason so the student is notified immediately."
      >
        <div className="space-y-4">
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="E.g. Item ran out of stock during rush hour"
            className="w-full rounded-xl border border-[#E5E5DC] p-3 text-sm"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={updatingOrder}
              onClick={() =>
                rejectTarget &&
                void handleOrderStatusChange(
                  rejectTarget.id,
                  "REJECTED",
                  rejectReason
                )
              }
            >
              Confirm Rejection
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Food Modal */}
      <Modal
        open={foodModalOpen}
        onClose={() => setFoodModalOpen(false)}
        title={editingFood ? `Edit ${editingFood.name}` : "Add New Food Item"}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveFood} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Dish Name
              </label>
              <input
                type="text"
                required
                value={foodForm.name}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, name: e.target.value })
                }
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Price (₹)
              </label>
              <input
                type="number"
                step="0.5"
                min="1"
                required
                value={foodForm.price}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, price: e.target.value })
                }
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Category
              </label>
              <select
                value={foodForm.categoryId}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, categoryId: e.target.value })
                }
                className="w-full h-10 px-3 rounded-xl border border-[#E5E5DC] text-sm"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Description
              </label>
              <textarea
                rows={2}
                required
                value={foodForm.description}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, description: e.target.value })
                }
                className="w-full p-3 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Dish Image URL or Upload
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={foodForm.image}
                  onChange={(e) =>
                    setFoodForm({ ...foodForm, image: e.target.value })
                  }
                  className="flex-1 h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-xs font-mono"
                />
                <label className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl bg-[#FAFAF7] border border-[#E5E5DC] text-xs font-bold cursor-pointer hover:bg-[#FFF3BF]">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingImage ? "Uploading..." : "Upload"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleUploadImage}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Prep Time (mins)
              </label>
              <input
                type="number"
                min="1"
                max="120"
                value={foodForm.preparationTime}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, preparationTime: e.target.value })
                }
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Allergens (Optional)
              </label>
              <input
                type="text"
                value={foodForm.allergens}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, allergens: e.target.value })
                }
                placeholder="Dairy, Gluten..."
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Ingredients (Optional)
              </label>
              <input
                type="text"
                value={foodForm.ingredients}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, ingredients: e.target.value })
                }
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={foodForm.isVeg}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, isVeg: e.target.checked })
                }
              />
              Vegetarian
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={foodForm.isAvailable}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, isAvailable: e.target.checked })
                }
              />
              Available Now
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={foodForm.isFeatured}
                onChange={(e) =>
                  setFoodForm({ ...foodForm, isFeatured: e.target.checked })
                }
              />
              Featured on Home
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#ECECE6]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFoodModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingFood}>
              {editingFood ? "Save Changes" : "Create Item"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Category Modal */}
      <Modal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        title={editingCategory ? "Edit Category" : "Create Category"}
      >
        <form onSubmit={handleSaveCategory} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
              Category Name
            </label>
            <input
              type="text"
              required
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
              Description
            </label>
            <input
              type="text"
              value={catForm.description}
              onChange={(e) =>
                setCatForm({ ...catForm, description: e.target.value })
              }
              className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input
              type="checkbox"
              checked={catForm.isActive}
              onChange={(e) =>
                setCatForm({ ...catForm, isActive: e.target.checked })
              }
            />
            Active & Visible on Menu
          </label>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCategoryModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={savingCategory}>
              Save Category
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteOrderTarget)}
        onClose={() => setDeleteOrderTarget(null)}
        onConfirm={handleDeleteOrder}
        title="Delete order?"
        message={`Permanently delete order ${deleteOrderTarget?.orderNumber} (${formatCurrency(
          deleteOrderTarget?.totalAmount ?? 0
        )})? This removes its order items and payment records and cannot be undone.`}
        confirmLabel="Delete Order"
      />

      <ConfirmDialog
        open={Boolean(deleteFoodTarget)}
        onClose={() => setDeleteFoodTarget(null)}
        onConfirm={handleDeleteFood}
        title="Delete food item?"
        message={`Delete "${deleteFoodTarget?.name}" from the menu? Historical orders will keep their item name and price snapshot.`}
        confirmLabel="Delete Item"
      />

      <ConfirmDialog
        open={Boolean(deleteCategoryTarget)}
        onClose={() => setDeleteCategoryTarget(null)}
        onConfirm={handleDeleteCategory}
        title="Delete category?"
        message={`Delete category "${deleteCategoryTarget?.name}"? Categories with linked food items cannot be deleted until items are moved.`}
        confirmLabel="Delete Category"
      />

      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Issue Refund — ${refundTarget?.orderNumber ?? ""}`}
        description="Process a full or partial gateway refund via Razorpay."
      >
        {refundTarget && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setIssuingRefund(true);
              try {
                const res = await fetch(
                  `/api/payments/${refundTarget.id}/refund`,
                  {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      amount: Number(refundAmount),
                      reason: refundReason,
                    }),
                  }
                );
                const json = await res.json();
                if (!res.ok || !json.success) {
                  showToast(json.error || "Refund failed", "error");
                  return;
                }
                showToast("Refund initiated successfully", "success");
                setRefundTarget(null);
                await refreshAll();
              } finally {
                setIssuingRefund(false);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Refund Amount (₹)
              </label>
              <input
                type="number"
                step="0.01"
                min="1"
                max={refundTarget.amount}
                required
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-[#555555] mb-1">
                Refund Reason
              </label>
              <textarea
                rows={3}
                required
                minLength={3}
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="E.g. Item out of stock / cancelled before prep"
                className="w-full p-3 rounded-xl border border-[#E5E5DC] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRefundTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="danger" loading={issuingRefund}>
                Confirm Refund
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
