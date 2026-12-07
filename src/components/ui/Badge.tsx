import React from "react";
import { cn } from "@/lib/utils/format";

export function VegIndicator({ isVeg }: { isVeg: boolean }) {
  return (
    <span
      title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      aria-label={isVeg ? "Vegetarian" : "Non-Vegetarian"}
      className={cn(
        "inline-flex items-center justify-center w-4 h-4 rounded-[4px] border shrink-0 bg-white",
        isVeg ? "border-[#16A34A]" : "border-[#DC2626]"
      )}
    >
      <span
        className={cn(
          "w-2 h-2 rounded-full",
          isVeg ? "bg-[#16A34A]" : "bg-[#DC2626]"
        )}
      />
    </span>
  );
}

export function StatusBadge({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border",
        className
      )}
    >
      {label}
    </span>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-xl bg-[#EFEFE8]", className)}
      aria-hidden="true"
    />
  );
}
