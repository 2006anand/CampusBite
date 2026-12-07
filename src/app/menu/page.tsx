import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { MenuExplorer } from "@/components/food/MenuExplorer";
import { listCategories, listFoodItems } from "@/services/food.service";
import { getCanteenSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Canteen Menu",
  description:
    "Browse fresh campus canteen dishes, filter by category and dietary preferences, and order online.",
};

export default async function MenuPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const resolved = await searchParams;
  const initialCategory = resolved.category ?? "all";

  const [{ items }, categories, settings] = await Promise.all([
    listFoodItems({
      category: initialCategory !== "all" ? initialCategory : undefined,
      limit: 50,
    }),
    listCategories(false),
    getCanteenSettings(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#171717] mb-5"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Home
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
              {settings.canteenName}
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#171717] mt-1">
              Today&apos;s Live Menu
            </h1>
            <p className="text-sm text-[#555555] mt-1.5">
              Freshly prepared meals with real-time kitchen availability.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-[#FAFAF7] border border-[#ECECE6] text-xs font-semibold text-[#171717]">
            <span
              className={`w-2 h-2 rounded-full ${
                settings.isOpen ? "bg-[#16A34A]" : "bg-[#DC2626]"
              }`}
            />
            {settings.isOpen
              ? `Accepting orders until ${settings.closingTime}`
              : "Canteen currently closed"}
          </div>
        </div>

        <MenuExplorer
          initialItems={items}
          categories={categories}
          initialCategory={initialCategory}
        />
      </main>
      <Footer />
    </div>
  );
}
