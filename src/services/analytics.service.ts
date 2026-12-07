import { prisma } from "@/lib/db/prisma";
import { roundMoney } from "@/lib/utils/format";

export interface AdminAnalyticsDTO {
  summary: {
    todayRevenue: number;
    weeklyRevenue: number;
    monthlyRevenue: number;
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    completedOrders: number;
    activeMenuItems: number;
    averageOrderValue: number;
  };
  revenueSeries: Array<{
    date: string;
    revenue: number;
    orders: number;
  }>;
  popularItems: Array<{
    name: string;
    quantity: number;
    revenue: number;
  }>;
  statusDistribution: Array<{
    status: string;
    count: number;
  }>;
  paymentDistribution: Array<{
    method: string;
    count: number;
    amount: number;
  }>;
}

export async function getAdminAnalytics(days = 14): Promise<AdminAnalyticsDTO> {
  const safeDays = Math.min(90, Math.max(1, days));
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const startOfMonth = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const rangeStart = new Date(now.getTime() - (safeDays - 1) * 24 * 60 * 60 * 1000);
  rangeStart.setHours(0, 0, 0, 0);

  const [allOrders, activeMenuItems, orderItems] = await Promise.all([
    prisma.order.findMany({
      where: { createdAt: { gte: startOfMonth } },
      select: {
        id: true,
        totalAmount: true,
        orderStatus: true,
        paymentStatus: true,
        paymentMethod: true,
        createdAt: true,
      },
    }),
    prisma.foodItem.count({ where: { isAvailable: true } }),
    prisma.orderItem.findMany({
      where: {
        order: {
          createdAt: { gte: rangeStart },
          orderStatus: { notIn: ["CANCELLED", "REJECTED"] },
        },
      },
      select: {
        itemName: true,
        quantity: true,
        totalPrice: true,
      },
    }),
  ]);

  const validOrders = allOrders.filter(
    (o) => o.orderStatus !== "CANCELLED" && o.orderStatus !== "REJECTED"
  );

  const isRevenueOrder = (o: (typeof allOrders)[number]) =>
    o.paymentStatus === "PAID" || o.orderStatus === "COMPLETED";

  const todayRevenue = roundMoney(
    validOrders
      .filter((o) => o.createdAt >= startOfToday && isRevenueOrder(o))
      .reduce((s, o) => s + Number(o.totalAmount), 0)
  );

  const weeklyRevenue = roundMoney(
    validOrders
      .filter((o) => o.createdAt >= startOfWeek && isRevenueOrder(o))
      .reduce((s, o) => s + Number(o.totalAmount), 0)
  );

  const monthlyRevenue = roundMoney(
    validOrders
      .filter((o) => isRevenueOrder(o))
      .reduce((s, o) => s + Number(o.totalAmount), 0)
  );

  const rangeOrders = allOrders.filter((o) => o.createdAt >= rangeStart);
  const rangeValid = rangeOrders.filter(
    (o) => o.orderStatus !== "CANCELLED" && o.orderStatus !== "REJECTED"
  );
  const totalRevenue = roundMoney(
    rangeValid
      .filter((o) => isRevenueOrder(o))
      .reduce((s, o) => s + Number(o.totalAmount), 0)
  );

  const pendingOrders = allOrders.filter((o) =>
    ["PENDING", "CONFIRMED", "PREPARING", "READY_FOR_PICKUP"].includes(
      o.orderStatus
    )
  ).length;

  const completedOrders = rangeOrders.filter(
    (o) => o.orderStatus === "COMPLETED"
  ).length;

  const paidOrCompleted = rangeValid.filter((o) => isRevenueOrder(o));
  const averageOrderValue =
    paidOrCompleted.length > 0
      ? roundMoney(totalRevenue / paidOrCompleted.length)
      : 0;

  // Build daily revenue series for the requested range
  const dayBuckets = new Map<string, { revenue: number; orders: number }>();
  for (let i = 0; i < safeDays; i++) {
    const d = new Date(rangeStart.getTime() + i * 24 * 60 * 60 * 1000);
    const key = d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    dayBuckets.set(key, { revenue: 0, orders: 0 });
  }

  for (const o of rangeValid) {
    const key = o.createdAt.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
    });
    const bucket = dayBuckets.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (isRevenueOrder(o)) {
        bucket.revenue = roundMoney(bucket.revenue + Number(o.totalAmount));
      }
    }
  }

  const revenueSeries = Array.from(dayBuckets.entries()).map(([date, val]) => ({
    date,
    revenue: val.revenue,
    orders: val.orders,
  }));

  // Popular food items aggregation
  const itemMap = new Map<string, { quantity: number; revenue: number }>();
  for (const it of orderItems) {
    const prev = itemMap.get(it.itemName) ?? { quantity: 0, revenue: 0 };
    itemMap.set(it.itemName, {
      quantity: prev.quantity + it.quantity,
      revenue: roundMoney(prev.revenue + Number(it.totalPrice)),
    });
  }
  const popularItems = Array.from(itemMap.entries())
    .map(([name, val]) => ({ name, ...val }))
    .sort((a, b) => b.quantity - a.quantity)
    .slice(0, 6);

  // Order status distribution
  const statusCounts = new Map<string, number>();
  for (const o of rangeOrders) {
    statusCounts.set(o.orderStatus, (statusCounts.get(o.orderStatus) ?? 0) + 1);
  }
  const statusDistribution = Array.from(statusCounts.entries()).map(
    ([status, count]) => ({ status, count })
  );

  // Payment method distribution
  const paymentMap = new Map<string, { count: number; amount: number }>();
  for (const o of rangeValid) {
    const prev = paymentMap.get(o.paymentMethod) ?? { count: 0, amount: 0 };
    paymentMap.set(o.paymentMethod, {
      count: prev.count + 1,
      amount: roundMoney(prev.amount + Number(o.totalAmount)),
    });
  }
  const paymentDistribution = Array.from(paymentMap.entries()).map(
    ([method, val]) => ({ method, ...val })
  );

  return {
    summary: {
      todayRevenue,
      weeklyRevenue,
      monthlyRevenue,
      totalRevenue,
      totalOrders: rangeOrders.length,
      pendingOrders,
      completedOrders,
      activeMenuItems,
      averageOrderValue,
    },
    revenueSeries,
    popularItems,
    statusDistribution,
    paymentDistribution,
  };
}
