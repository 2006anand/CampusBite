"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import type { FoodItemDTO } from "@/types";
import { formatCurrency } from "@/lib/utils/format";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";
import { VegIndicator } from "@/components/ui/Badge";

export function FoodDetailClient({ item }: { item: FoodItemDTO }) {
  const { cart, addToCart, setCartDrawerOpen } = useApp();
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  const handleAddToCart = async () => {
    setAdding(true);
    const ok = await addToCart(item.id, quantity);
    setAdding(false);
    if (ok) {
      setCartDrawerOpen(true);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <Link
        href="/menu"
        className="inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#171717] mb-8"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Menu
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-start">
        <div className="rounded-3xl overflow-hidden bg-[#FAFAF7] border border-[#ECECE6] aspect-[4/3] relative shadow-sm">
          <img
            src={item.image}
            alt={item.name}
            className={`w-full h-full object-cover ${
              !item.isAvailable ? "opacity-60 grayscale" : ""
            }`}
          />
          {item.isFeatured && (
            <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FFD43B] text-xs font-bold text-[#171717] shadow-sm">
              <Sparkles className="w-3.5 h-3.5" />
              Campus Favourite
            </span>
          )}
        </div>

        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <VegIndicator isVeg={item.isVeg} />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                {item.category?.name ?? "Menu Item"}
              </span>
              <span
                className={`ml-auto px-3 py-1 rounded-full text-xs font-semibold ${
                  item.isAvailable
                    ? "bg-emerald-50 text-[#16A34A] border border-emerald-200"
                    : "bg-red-50 text-[#DC2626] border border-red-200"
                }`}
              >
                {item.isAvailable ? "Available Now" : "Sold Out"}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#171717]">
              {item.name}
            </h1>
            <p className="text-2xl font-extrabold text-[#171717] mt-3">
              {formatCurrency(item.price)}
            </p>
          </div>

          <p className="text-base text-[#555555] leading-relaxed">
            {item.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Prep Time
              </p>
              <p className="mt-1 font-bold text-sm text-[#171717] flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#171717]" />
                {item.preparationTime} minutes
              </p>
            </div>
            <div className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777777]">
                Dietary Type
              </p>
              <p className="mt-1 font-bold text-sm text-[#171717]">
                {item.isVeg ? "100% Vegetarian" : "Non-Vegetarian"}
              </p>
            </div>
          </div>

          {item.ingredients && (
            <div className="p-4 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6]">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#777777] mb-1">
                Ingredients
              </p>
              <p className="text-sm text-[#242424]">{item.ingredients}</p>
            </div>
          )}

          {item.allergens && (
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 flex items-start gap-3">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-900">
                  Allergen Information
                </p>
                <p className="text-xs text-amber-800 mt-0.5">{item.allergens}</p>
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-[#ECECE6] flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
            <div className="inline-flex items-center justify-between sm:justify-center gap-3 bg-[#FAFAF7] border border-[#E5E5DC] rounded-2xl px-3 h-12">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-8 h-8 rounded-xl bg-white border border-[#E5E5DC] flex items-center justify-center hover:bg-[#FFF3BF] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-bold text-base">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                aria-label="Increase quantity"
                className="w-8 h-8 rounded-xl bg-white border border-[#E5E5DC] flex items-center justify-center hover:bg-[#FFF3BF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <Button
              size="lg"
              className="flex-1"
              disabled={!item.isAvailable}
              loading={adding}
              onClick={handleAddToCart}
            >
              <ShoppingBag className="w-5 h-5" />
              {item.isAvailable
                ? `Add to Cart — ${formatCurrency(item.price * quantity)}`
                : "Currently Unavailable"}
            </Button>
          </div>
          <p className="text-xs text-[#777777]">
            Want custom spice level or extra chutney? Add special instructions at
            checkout.
          </p>
          {(cart?.itemCount ?? 0) > 0 && (
            <Link href="/checkout" className="inline-block">
              <Button variant="dark" size="sm">
                Proceed to Checkout ({cart?.itemCount} in cart)
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
