"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Clock,
  Smartphone,
  ShieldCheck,
  Zap,
  CheckCircle2,
  ChevronDown,
  Utensils,
  Bell,
  Sparkles,
} from "lucide-react";
import type { CanteenSettingsDTO, CategoryDTO, FoodItemDTO } from "@/types";
import { FoodCard } from "@/components/food/FoodCard";
import { Button } from "@/components/ui/Button";

const FAQS = [
  {
    q: "How do I skip the canteen queue using CampusBite?",
    a: "Browse the live menu from your phone or laptop, add meals to your cart, pick your pickup time slot, and pay via UPI/Card or Cash (when enabled). You'll get an order number and live notifications as soon as your food is ready at the counter.",
  },
  {
    q: "What payment methods are supported?",
    a: "CampusBite supports UPI, Debit & Credit Cards, and Net Banking through Razorpay, along with Cash on Pickup when enabled by your canteen administrator.",
  },
  {
    q: "Can I schedule a pickup between lectures?",
    a: "Yes! At checkout you can select ASAP (10–15 mins) or choose an upcoming break slot so the kitchen prepares your food right before you arrive.",
  },
  {
    q: "How do I know when my order is ready?",
    a: "Your Student Dashboard features a live order tracker showing Pending, Confirmed, Preparing, and Ready for Pickup stages, plus instant in-app notifications.",
  },
];

export function HomeClient({
  featuredItems,
  categories,
  settings,
}: {
  featuredItems: FoodItemDTO[];
  categories: CategoryDTO[];
  settings: CanteenSettingsDTO;
}) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="flex flex-col">
      {/* Live Canteen Announcement Strip */}
      {settings.isAnnouncementActive && settings.announcementText && (
        <div className="bg-[#FFF3BF] border-b border-[#f3df8a] px-4 py-2.5 text-center text-xs sm:text-sm font-semibold text-[#171717]">
          <span className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" />
            {settings.announcementText}
          </span>
        </div>
      )}

      {/* Hero Section */}
      <section className="bg-white border-b border-[#ECECE6] overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FAFAF7] border border-[#ECECE6] text-xs font-semibold text-[#171717]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    settings.isOpen ? "bg-[#16A34A]" : "bg-[#DC2626]"
                  }`}
                />
                {settings.canteenName} •{" "}
                {settings.isOpen
                  ? `Open Now (${settings.openingTime} – ${settings.closingTime})`
                  : "Currently Closed"}
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-[#171717] leading-[1.08]">
                Your Campus Cravings,{" "}
                <span className="relative inline-block">
                  <span className="relative z-10">Just a Tap Away.</span>
                  <span
                    className="absolute bottom-1 left-0 right-0 h-3.5 bg-[#FFD43B] -z-0 rounded-sm"
                    aria-hidden="true"
                  />
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#555555] max-w-xl leading-relaxed">
                Skip the queue. Explore your favourite canteen meals, order
                online, and pick them up fresh.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link href="/menu">
                  <Button size="lg" variant="primary">
                    Explore Menu
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
                <Link href="/register">
                  <Button size="lg" variant="dark">
                    Start Ordering
                  </Button>
                </Link>
              </div>

              <div className="pt-4 grid grid-cols-3 gap-4 max-w-md border-t border-[#F0F0E8]">
                <div>
                  <p className="font-extrabold text-xl text-[#171717]">10 min</p>
                  <p className="text-xs text-[#777777]">Avg. prep speed</p>
                </div>
                <div>
                  <p className="font-extrabold text-xl text-[#171717]">Zero</p>
                  <p className="text-xs text-[#777777]">Counter queues</p>
                </div>
                <div>
                  <p className="font-extrabold text-xl text-[#171717]">UPI & Cash</p>
                  <p className="text-xs text-[#777777]">Instant checkout</p>
                </div>
              </div>
            </motion.div>

            {/* Hero Visual Composition */}
            <motion.div
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-6 relative"
            >
              <div className="relative rounded-[32px] overflow-hidden bg-[#FAFAF7] border border-[#ECECE6] shadow-[0_24px_60px_rgba(23,23,23,0.1)] aspect-[4/3]">
                <img
                  src="/images/food/hero-feast.jpg"
                  alt="CampusBite gourmet campus meal spread with burger, bowl, and cold coffee"
                  className="w-full h-full object-cover"
                />

                {/* Floating Live Order Card UI */}
                <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:w-72 bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-[#ECECE6] shadow-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#777777]">
                      Order #CB-2041
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-[#16A34A] text-[11px] font-bold border border-emerald-200">
                      Ready for Pickup
                    </span>
                  </div>
                  <p className="font-bold text-sm text-[#171717] mt-1">
                    Masala Dosa + Cold Coffee
                  </p>
                  <div className="mt-2.5 flex items-center justify-between text-xs text-[#777777]">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#171717]" />
                      Counter 1
                    </span>
                    <span className="font-bold text-[#171717]">₹160.00</span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Food Categories */}
      <section className="bg-[#FAFAF7] py-16 border-b border-[#ECECE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
                Curated For Campus
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#171717] mt-1">
                Explore Food Categories
              </h2>
            </div>
            <Link
              href="/menu"
              className="text-sm font-bold text-[#171717] hover:underline inline-flex items-center gap-1"
            >
              View full menu <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/menu?category=${cat.slug}`}
                className="group bg-white rounded-2xl p-4 border border-[#ECECE6] hover:border-[#FFD43B] hover:shadow-md transition-all text-center flex flex-col items-center"
              >
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#FAFAF7] mb-3 border border-[#F1F1EA]">
                  <img
                    src={cat.image || "/images/food/hero-feast.jpg"}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>
                <h3 className="font-bold text-sm text-[#171717] leading-snug">
                  {cat.name}
                </h3>
                <p className="text-xs text-[#777777] mt-1">
                  {cat._count?.foodItems ?? 0} items
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Popular Food Items */}
      <section className="bg-white py-16 border-b border-[#ECECE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
                Student Favourites
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#171717] mt-1">
                Popular On Campus Today
              </h2>
            </div>
            <Link href="/menu">
              <Button variant="outline" size="sm">
                Browse All Dishes
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredItems.map((item) => (
              <FoodCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </section>

      {/* How CampusBite Works */}
      <section id="how-it-works" className="bg-[#FAFAF7] py-16 border-b border-[#ECECE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
              Tap. Order. Eat.
            </span>
            <h2 className="text-3xl font-extrabold text-[#171717] mt-1">
              How CampusBite Works
            </h2>
            <p className="text-sm sm:text-base text-[#555555] mt-2">
              Three effortless steps between class breaks and your next hot meal.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                icon: Smartphone,
                title: "Tap & Pick Your Meal",
                desc: "Search live canteen availability, filter veg/non-veg options, and customize your cart with special instructions.",
              },
              {
                step: "02",
                icon: ShieldCheck,
                title: "Pay & Choose Pickup Slot",
                desc: "Pay securely in seconds with UPI, Cards, or Net Banking via Razorpay—or Cash at pickup when enabled.",
              },
              {
                step: "03",
                icon: Bell,
                title: "Collect With Order Number",
                desc: "Track live kitchen preparation status and walk straight to the pickup counter when your order turns Ready.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="bg-white rounded-3xl p-7 border border-[#ECECE6] shadow-xs relative"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF3BF] flex items-center justify-center">
                    <item.icon className="w-6 h-6 text-[#171717]" />
                  </div>
                  <span className="font-mono text-sm font-bold text-[#777777]">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-bold text-lg text-[#171717]">{item.title}</h3>
                <p className="text-sm text-[#555555] mt-2 leading-relaxed">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose CampusBite / Features */}
      <section className="bg-white py-16 border-b border-[#ECECE6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
                Why Choose CampusBite
              </span>
              <h2 className="text-3xl font-extrabold text-[#171717] leading-tight">
                Built for busy college schedules & high-volume canteens.
              </h2>
              <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
                No more spending your 20-minute break standing in a crowded
                billing line. CampusBite connects students, kitchen chefs, and
                canteen managers in real time.
              </p>
              <Link href="/about" className="inline-block pt-2">
                <Button variant="outline">Learn About Our Mission</Button>
              </Link>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: Zap,
                  title: "Real-Time Kitchen Board",
                  desc: "Orders route instantly to the kitchen display so chefs cook in exact pickup order.",
                },
                {
                  icon: Clock,
                  title: "Scheduled Break Slots",
                  desc: "Pre-order during lectures and collect fresh food right between classes.",
                },
                {
                  icon: Utensils,
                  title: "Live Menu Availability",
                  desc: "Items sold out in the canteen automatically disable online to prevent failed orders.",
                },
                {
                  icon: CheckCircle2,
                  title: "Verified Digital Receipts",
                  desc: "Server-verified payments and printable receipts for every campus order.",
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="p-6 rounded-3xl bg-[#FAFAF7] border border-[#ECECE6]"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FFD43B] flex items-center justify-center mb-3.5">
                    <feat.icon className="w-5 h-5 text-[#171717]" />
                  </div>
                  <h3 className="font-bold text-base text-[#171717]">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-[#555555] mt-1.5 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="bg-[#FAFAF7] py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <span className="text-xs font-bold uppercase tracking-widest text-[#777777]">
              Got Questions?
            </span>
            <h2 className="text-3xl font-extrabold text-[#171717] mt-1">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="bg-white rounded-2xl border border-[#ECECE6] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 py-4 flex items-center justify-between text-left gap-4 cursor-pointer"
                  >
                    <span className="font-bold text-sm sm:text-base text-[#171717]">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[#777777] transition-transform shrink-0 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-[#555555] leading-relaxed border-t border-[#F4F4EE] pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
