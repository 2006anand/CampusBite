import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Clock, Users, TrendingUp, UtensilsCrossed, ArrowRight, ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "About CampusBite",
  description:
    "How CampusBite eliminates college canteen queues with digital ordering, live kitchen tracking, and seamless payments.",
};

export default function AboutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <section className="bg-[#FAFAF7] border-b border-[#ECECE6] py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-5">
            <div className="flex justify-start">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#555555] hover:text-[#171717]"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </Link>
            </div>
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#FFF3BF] text-xs font-bold text-[#171717]">
              Tap. Order. Eat.
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#171717]">
              Reimagining Campus Dining From Queue to Counter.
            </h1>
            <p className="text-base sm:text-lg text-[#555555] leading-relaxed">
              CampusBite is a purpose-built college canteen ordering and kitchen
              management ecosystem designed to give students their breaks back
              while empowering canteen operators with real-time visibility.
            </p>
          </div>
        </section>

        <section className="py-16 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="p-8 rounded-3xl bg-white border border-[#ECECE6] shadow-xs space-y-3">
              <h2 className="text-2xl font-extrabold text-[#171717]">
                The Problem We Solve
              </h2>
              <p className="text-sm sm:text-base text-[#555555] leading-relaxed">
                Between back-to-back lectures, lab sessions, and library hours,
                students have only a narrow window to eat. Traditional college
                canteens face massive lunch-hour bottlenecks—crowded billing
                counters, paper tokens, out-of-stock surprises, and manual cash
                reconciliation.
              </p>
            </div>

            <div className="p-8 rounded-3xl bg-[#FFF3BF]/50 border border-[#f2df8d] space-y-3">
              <h2 className="text-2xl font-extrabold text-[#171717]">
                Our Vision
              </h2>
              <p className="text-sm sm:text-base text-[#242424] leading-relaxed">
                Every campus canteen deserves consumer-grade food-tech
                infrastructure. CampusBite unifies student self-ordering,
                server-verified Razorpay payments, live kitchen preparation
                boards, and data-driven canteen analytics in one fast platform.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            {[
              {
                icon: Clock,
                title: "For Students",
                desc: "Browse live menus, order in seconds, schedule pickups between classes, and get notified the moment food is ready.",
              },
              {
                icon: UtensilsCrossed,
                title: "For Kitchen Teams",
                desc: "Clear queue-ordered Kanban tickets with special instructions and one-tap status progression.",
              },
              {
                icon: TrendingUp,
                title: "For Canteen Admins",
                desc: "Instant revenue insights, popular dish analytics, menu toggles, and zero-leakage digital payment ledgers.",
              },
            ].map((card) => (
              <div
                key={card.title}
                className="p-7 rounded-3xl bg-[#FAFAF7] border border-[#ECECE6]"
              >
                <div className="w-11 h-11 rounded-2xl bg-[#FFD43B] flex items-center justify-center mb-4">
                  <card.icon className="w-5 h-5 text-[#171717]" />
                </div>
                <h3 className="font-bold text-lg text-[#171717]">{card.title}</h3>
                <p className="text-sm text-[#555555] mt-2 leading-relaxed">
                  {card.desc}
                </p>
              </div>
            ))}
          </div>

          <div className="bg-[#171717] text-white rounded-3xl p-8 sm:p-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-bold text-[#FFD43B] uppercase tracking-wider">
                <Users className="w-4 h-4" />
                Ready to skip the line?
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold">
                Start ordering with CampusBite today.
              </h2>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/menu">
                <Button variant="primary" size="lg">
                  Explore Menu
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link href="/register">
                <Button
                  variant="outline"
                  size="lg"
                  className="bg-transparent text-white border-neutral-700 hover:bg-neutral-800"
                >
                  Create Student Account
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
