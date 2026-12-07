"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils/format";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "dark" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-[#FFD43B] text-[#171717] hover:bg-[#f5c61d] active:scale-[0.99] shadow-xs font-semibold",
    dark: "bg-[#171717] text-white hover:bg-[#2a2a2a] active:scale-[0.99] font-semibold",
    secondary:
      "bg-[#FFF3BF] text-[#171717] hover:bg-[#ffeb99] font-semibold",
    outline:
      "bg-white text-[#171717] border border-[#E5E5DC] hover:bg-[#FAFAF7] font-medium",
    ghost: "bg-transparent text-[#242424] hover:bg-[#FAFAF7] font-medium",
    danger: "bg-[#DC2626] text-white hover:bg-[#b91c1c] font-semibold",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "h-9 px-3.5 text-sm rounded-xl",
    md: "h-11 px-5 text-sm rounded-xl",
    lg: "h-12 px-6 text-base rounded-2xl",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#171717]",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
