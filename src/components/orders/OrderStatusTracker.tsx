import React from "react";
import type { OrderStatus } from "@prisma/client";
import { Check, Clock, ChefHat, PackageCheck, XCircle } from "lucide-react";
import { ORDER_STATUS_FLOW, ORDER_STATUS_META } from "@/lib/utils/order-status";

const STEP_ICONS = [Clock, Check, ChefHat, PackageCheck, Check];

export function OrderStatusTracker({
  status,
  rejectionReason,
}: {
  status: OrderStatus;
  rejectionReason?: string | null;
}) {
  if (status === "CANCELLED" || status === "REJECTED") {
    const meta = ORDER_STATUS_META[status];
    return (
      <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3">
        <XCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-sm text-[#DC2626]">{meta.label}</p>
          <p className="text-xs text-red-700 mt-0.5">
            {rejectionReason || meta.description}
          </p>
        </div>
      </div>
    );
  }

  if (status === "PAYMENT_PENDING") {
    const meta = ORDER_STATUS_META[status];
    return (
      <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex items-start gap-3">
        <Clock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-sm text-amber-900">{meta.label}</p>
          <p className="text-xs text-amber-800 mt-0.5">{meta.description}</p>
        </div>
      </div>
    );
  }

  const currentIdx = ORDER_STATUS_FLOW.indexOf(status);

  return (
    <div className="w-full py-2">
      <div className="grid grid-cols-5 gap-2 relative">
        {ORDER_STATUS_FLOW.map((step, idx) => {
          const Icon = STEP_ICONS[idx] ?? Check;
          const isCompleted = idx < currentIdx || status === "COMPLETED";
          const isCurrent = idx === currentIdx && status !== "COMPLETED";
          const label = ORDER_STATUS_META[step].label;

          return (
            <div key={step} className="flex flex-col items-center text-center relative">
              {idx > 0 && (
                <div
                  className={`hidden sm:block absolute top-4 right-1/2 w-full h-0.5 -z-0 ${
                    idx <= currentIdx ? "bg-[#FFD43B]" : "bg-[#E5E5DC]"
                  }`}
                />
              )}
              <div
                className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                  isCompleted
                    ? "bg-[#16A34A] border-[#16A34A] text-white"
                    : isCurrent
                    ? "bg-[#FFD43B] border-[#171717] text-[#171717] ring-4 ring-[#FFF3BF]"
                    : "bg-white border-[#E5E5DC] text-[#999999]"
                }`}
              >
                <Icon className="w-4 h-4" />
              </div>
              <span
                className={`mt-2 text-[10px] sm:text-xs font-semibold leading-tight ${
                  isCompleted || isCurrent ? "text-[#171717]" : "text-[#888888]"
                }`}
              >
                {label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
