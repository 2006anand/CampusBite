import React from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { FoodDetailClient } from "@/components/food/FoodDetailClient";
import { getFoodItemById } from "@/services/food.service";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const item = await getFoodItemById(id);
  return {
    title: item ? item.name : "Dish Not Found",
    description: item?.description ?? "CampusBite dish details",
  };
}

export default async function FoodDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = await getFoodItemById(id);
  if (!item) {
    notFound();
  }

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <FoodDetailClient item={item} />
      </main>
      <Footer />
    </div>
  );
}
