"use client";

import React from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { AdminAnalyticsDTO } from "@/services/analytics.service";
import { formatCurrency } from "@/lib/utils/format";

const PIE_COLORS = [
  "#FFD43B",
  "#171717",
  "#16A34A",
  "#F59E0B",
  "#777777",
  "#DC2626",
];

export function AdminCharts({ analytics }: { analytics: AdminAnalyticsDTO }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Revenue Over Time */}
      <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
        <h3 className="font-bold text-base text-[#171717] mb-1">
          Revenue Trend
        </h3>
        <p className="text-xs text-[#777777] mb-5">
          Daily verified & completed order revenue (INR)
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={analytics.revenueSeries}>
              <defs>
                <linearGradient id="cbYellowGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FFD43B" stopOpacity={0.65} />
                  <stop offset="95%" stopColor="#FFD43B" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0F0E8" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#777777" }} />
              <YAxis tick={{ fontSize: 11, fill: "#777777" }} />
              <Tooltip
                formatter={(val) => [formatCurrency(Number(val ?? 0)), "Revenue"]}
                contentStyle={{
                  borderRadius: "14px",
                  border: "1px solid #ECECE6",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#171717"
                strokeWidth={2}
                fill="url(#cbYellowGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Orders Over Time */}
      <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
        <h3 className="font-bold text-base text-[#171717] mb-1">
          Orders Volume
        </h3>
        <p className="text-xs text-[#777777] mb-5">
          Daily valid campus orders placed
        </p>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={analytics.revenueSeries}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F0F0E8" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#777777" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#777777" }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "14px",
                  border: "1px solid #ECECE6",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="orders" fill="#171717" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Popular Food Items */}
      <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
        <h3 className="font-bold text-base text-[#171717] mb-1">
          Top Selling Dishes
        </h3>
        <p className="text-xs text-[#777777] mb-5">
          Most ordered menu items by quantity
        </p>
        {analytics.popularItems.length === 0 ? (
          <p className="text-sm text-[#777777] py-16 text-center">
            No order item data in this range yet.
          </p>
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.popularItems}
                layout="vertical"
                margin={{ left: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F0F0E8" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis
                  dataKey="name"
                  type="category"
                  width={130}
                  tick={{ fontSize: 11, fill: "#242424" }}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #ECECE6",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="quantity" fill="#FFD43B" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Order Status Distribution */}
      <div className="bg-white rounded-3xl border border-[#ECECE6] p-6">
        <h3 className="font-bold text-base text-[#171717] mb-1">
          Order Status Distribution
        </h3>
        <p className="text-xs text-[#777777] mb-5">
          Breakdown across order lifecycle states
        </p>
        {analytics.statusDistribution.length === 0 ? (
          <p className="text-sm text-[#777777] py-16 text-center">
            No orders in this date range.
          </p>
        ) : (
          <div className="h-64 w-full flex items-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={analytics.statusDistribution}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={86}
                  paddingAngle={3}
                >
                  {analytics.statusDistribution.map((entry, idx) => (
                    <Cell
                      key={entry.status}
                      fill={PIE_COLORS[idx % PIE_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: "14px",
                    border: "1px solid #ECECE6",
                    fontSize: "12px",
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-1.5 pr-4 shrink-0">
              {analytics.statusDistribution.map((entry, idx) => (
                <div key={entry.status} className="flex items-center gap-2 text-xs">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="text-[#555555]">
                    {entry.status.replaceAll("_", " ")}:
                  </span>
                  <span className="font-bold text-[#171717]">{entry.count}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
