"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Minus, Clock, Sparkles } from "lucide-react";
import type { FoodItemDTO } from "@/types";
import { formatCurrency } from "@/lib/utils/format";
import { useApp } from "@/components/providers/AppProvider";
import { VegIndicator } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function FoodCard({ item }: { item: FoodItemDTO }) {
  const { cart, addToCart, updateCartQty } = useApp();
  const [busy, setBusy] = useState(false);

  const cartItem = cart?.items.find((ci) => ci.foodItemId === item.id);

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!item.isAvailable || busy) return;
    setBusy(true);
    await addToCart(item.id, 1);
    setBusy(false);
  };

  const handleStep = async (e: React.MouseEvent, nextQty: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!cartItem || busy) return;
    setBusy(true);
    await updateCartQty(cartItem.id, nextQty);
    setBusy(false);
  };

  return (
    <div className="group bg-white rounded-3xl border border-[#ECECE6] overflow-hidden shadow-[0_2px_12px_rgba(23,23,23,0.03)] hover:shadow-[0_10px_28px_rgba(23,23,23,0.08)] transition-all duration-200 flex flex-col">
      <Link
        href={`/menu/${item.id}`}
        className="block relative overflow-hidden bg-[#FAFAF7] aspect-[4/3]"
      >
        <img
          src={item.image}
          alt={item.name}
          className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
            !item.isAvailable ? "opacity-50 grayscale" : ""
          }`}
        />
        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          {item.category && (
            <span className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs text-[11px] font-semibold text-[#171717] shadow-xs">
              {item.category.name}
            </span>
          )}
          {item.isFeatured && item.isAvailable && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFD43B] text-[11px] font-bold text-[#171717] shadow-xs">
              <Sparkles className="w-3 h-3" />
              Popular
            </span>
          )}
        </div>
        {!item.isAvailable && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="px-3.5 py-1.5 rounded-full bg-[#171717] text-white text-xs font-bold">
              Currently Sold Out
            </span>
          </div>
        )}
      </Link>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <Link
            href={`/menu/${item.id}`}
            className="flex items-center gap-2 min-w-0 hover:underline"
          >
            <VegIndicator isVeg={item.isVeg} />
            <h3 className="font-bold text-base text-[#171717] truncate">
              {item.name}
            </h3>
          </Link>
        </div>

        <p className="text-sm text-[#777777] mt-1.5 line-clamp-2 leading-relaxed flex-1">
          {item.description}
        </p>

        <div className="mt-4 pt-3.5 border-t border-[#F1F1EA] flex items-center justify-between gap-3">
          <div>
            <p className="font-extrabold text-lg text-[#171717] leading-none">
              {formatCurrency(item.price)}
            </p>
            <p className="text-[11px] text-[#777777] mt-1 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {item.preparationTime} mins
            </p>
          </div>

          {item.isAvailable && cartItem ? (
            <div
              className="inline-flex items-center justify-between h-9 min-w-[104px] px-1 rounded-xl bg-[#FFD43B] border border-[#f2c41e] shadow-xs"
              aria-label={`${item.name} cart quantity`}
            >
              <button
                type="button"
                disabled={busy}
                onClick={(e) => void handleStep(e, cartItem.quantity - 1)}
                aria-label={`Decrease ${item.name} quantity`}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-[#171717] hover:bg-black/10 disabled:opacity-50 transition cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span
                data-testid={`qty-${item.id}`}
                className="px-2 text-sm font-extrabold text-[#171717] tabular-nums"
              >
                {cartItem.quantity}
              </span>
              <button
                type="button"
                disabled={busy || cartItem.quantity >= 20}
                onClick={(e) => void handleStep(e, cartItem.quantity + 1)}
                aria-label={`Increase ${item.name} quantity`}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-[#171717] hover:bg-black/10 disabled:opacity-50 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <Button
              size="sm"
              variant={item.isAvailable ? "primary" : "outline"}
              disabled={!item.isAvailable}
              loading={busy}
              onClick={handleAdd}
              aria-label={`Add ${item.name} to cart`}
              className="min-w-[88px]"
            >
              <Plus className="w-4 h-4" />
              {item.isAvailable ? "Add" : "Sold Out"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
