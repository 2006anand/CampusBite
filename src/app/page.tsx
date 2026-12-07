import React from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { HomeClient } from "@/components/home/HomeClient";
import { listCategories, listFoodItems } from "@/services/food.service";
import { getCanteenSettings } from "@/services/settings.service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [{ items: featuredItems }, categories, settings] = await Promise.all([
    listFoodItems({ featuredOnly: true, limit: 6 }),
    listCategories(false),
    getCanteenSettings(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <HomeClient
          featuredItems={featuredItems}
          categories={categories}
          settings={settings}
        />
      </main>
      <Footer />
    </div>
  );
}
