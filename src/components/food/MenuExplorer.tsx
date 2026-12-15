"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Search, SlidersHorizontal, Utensils } from "lucide-react";
import type { CategoryDTO, FoodItemDTO } from "@/types";
import { FoodCard } from "@/components/food/FoodCard";
import { Skeleton } from "@/components/ui/Badge";
import { PaginationControls } from "@/components/ui/PaginationControls";

const MENU_PAGE_SIZE = 18;

export function MenuExplorer({
  initialItems,
  categories,
  initialCategory = "all",
}: {
  initialItems: FoodItemDTO[];
  categories: CategoryDTO[];
  initialCategory?: string;
}) {
  const [items, setItems] = useState<FoodItemDTO[]>(initialItems);
  const [menuPage, setMenuPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialCategory);
  const [dietary, setDietary] = useState<"all" | "veg" | "non-veg">("all");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [sort, setSort] = useState<"featured" | "price_asc" | "price_desc" | "newest">(
    "featured"
  );

  const fetchFiltered = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (category !== "all") params.set("category", category);
      if (dietary !== "all") params.set("dietary", dietary);
      if (maxPrice) params.set("maxPrice", maxPrice);
      params.set("sort", sort);

      const res = await fetch(`/api/food?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (json.success && json.data?.items) {
        setItems(json.data.items);
        setMenuPage(1);
      }
    } finally {
      setLoading(false);
    }
  }, [search, category, dietary, maxPrice, sort]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchFiltered();
    }, 220);
    return () => clearTimeout(timer);
  }, [fetchFiltered]);

  return (
    <div className="space-y-7">
      {/* Filter & Search Bar */}
      <div className="bg-[#FAFAF7] border border-[#ECECE6] rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#777777] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dosa, paneer burger, cold coffee, biryani..."
              aria-label="Search food items"
              className="w-full h-11 pl-11 pr-4 rounded-2xl bg-white border border-[#E5E5DC] text-sm text-[#171717] placeholder:text-[#999999] focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
            <div className="inline-flex rounded-2xl bg-white border border-[#E5E5DC] p-1">
              {(["all", "veg", "non-veg"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDietary(opt)}
                  className={`px-3.5 h-9 rounded-xl text-xs font-semibold capitalize transition cursor-pointer ${
                    dietary === opt
                      ? "bg-[#171717] text-white"
                      : "text-[#555555] hover:text-[#171717]"
                  }`}
                >
                  {opt === "all" ? "All" : opt === "veg" ? "Veg Only" : "Non-Veg"}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-white border border-[#E5E5DC] rounded-2xl px-3 h-11">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#777777]" />
              <select
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                aria-label="Maximum price filter"
                className="text-xs font-semibold text-[#171717] bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="">Any Price</option>
                <option value="80">Under ₹80</option>
                <option value="120">Under ₹120</option>
                <option value="160">Under ₹160</option>
              </select>
            </div>

            <select
              value={sort}
              onChange={(e) =>
                setSort(
                  e.target.value as "featured" | "price_asc" | "price_desc" | "newest"
                )
              }
              aria-label="Sort menu items"
              className="h-11 px-3.5 rounded-2xl bg-white border border-[#E5E5DC] text-xs font-semibold text-[#171717] focus:outline-none cursor-pointer"
            >
              <option value="featured">Sort: Popular</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Added</option>
            </select>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              category === "all"
                ? "bg-[#FFD43B] text-[#171717] shadow-xs"
                : "bg-white text-[#555555] border border-[#E5E5DC] hover:bg-[#FFF3BF]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.slug)}
              className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                category === cat.slug || category === cat.id
                  ? "bg-[#FFD43B] text-[#171717] shadow-xs"
                  : "bg-white text-[#555555] border border-[#E5E5DC] hover:bg-[#FFF3BF]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="bg-white rounded-3xl border border-[#ECECE6] p-4 space-y-3"
            >
              <Skeleton className="w-full aspect-[4/3]" />
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-[#FAFAF7] border border-[#ECECE6] rounded-3xl py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FFF3BF] mx-auto flex items-center justify-center mb-3">
            <Utensils className="w-6 h-6 text-[#171717]" />
          </div>
          <h3 className="font-bold text-lg text-[#171717]">No dishes match your filters</h3>
          <p className="text-sm text-[#777777] mt-1">
            Try clearing your search or selecting a different category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setCategory("all");
              setDietary("all");
              setMaxPrice("");
            }}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#FFD43B] text-[#171717] text-sm font-semibold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (() => {
        const totalMenuPages = Math.max(
          1,
          Math.ceil(items.length / MENU_PAGE_SIZE)
        );
        const safeMenuPage = Math.min(menuPage, totalMenuPages);
        const visibleItems = items.slice(
          (safeMenuPage - 1) * MENU_PAGE_SIZE,
          safeMenuPage * MENU_PAGE_SIZE
        );

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {visibleItems.map((item) => (
                <FoodCard key={item.id} item={item} />
              ))}
            </div>
            {totalMenuPages > 1 && (
              <div className="rounded-3xl border border-[#ECECE6] overflow-hidden bg-white">
                <PaginationControls
                  page={safeMenuPage}
                  totalPages={totalMenuPages}
                  totalItems={items.length}
                  itemLabel="dishes"
                  onPageChange={setMenuPage}
                />
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
