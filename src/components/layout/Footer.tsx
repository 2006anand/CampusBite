import React from "react";
import Link from "next/link";
import { UtensilsCrossed, Clock, MapPin, ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-[#171717] text-white mt-auto no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#FFD43B] flex items-center justify-center">
                <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
              </div>
              <div>
                <span className="font-extrabold text-lg tracking-tight block leading-none">
                  CampusBite
                </span>
                <span className="text-[10px] uppercase tracking-widest text-[#FFD43B]">
                  Tap. Order. Eat.
                </span>
              </div>
            </Link>
            <p className="text-sm text-neutral-400 leading-relaxed">
              Smart digital food ordering built for modern college campuses. Skip
              lunch-hour queues and pick up fresh meals right on schedule.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-sm text-white mb-4">Platform</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link href="/menu" className="hover:text-[#FFD43B] transition">
                  Browse Menu
                </Link>
              </li>
              <li>
                <Link href="/#how-it-works" className="hover:text-[#FFD43B] transition">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-[#FFD43B] transition">
                  About CampusBite
                </Link>
              </li>
              <li>
                <Link href="/student/dashboard" className="hover:text-[#FFD43B] transition">
                  Student Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-sm text-white mb-4">Portals</h3>
            <ul className="space-y-2.5 text-sm text-neutral-400">
              <li>
                <Link href="/login" className="hover:text-[#FFD43B] transition">
                  Student Login
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-[#FFD43B] transition">
                  Create Account
                </Link>
              </li>
              <li>
                <Link href="/kitchen" className="hover:text-[#FFD43B] transition">
                  Kitchen Display
                </Link>
              </li>
              <li>
                <Link href="/login?portal=admin" className="hover:text-[#FFD43B] transition">
                  Canteen Admin Login
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 text-sm text-neutral-400">
            <h3 className="font-semibold text-sm text-white mb-4">Canteen Info</h3>
            <p className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#FFD43B] shrink-0" />
              <span>Mon – Sat: 8:00 AM – 9:00 PM</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#FFD43B] shrink-0" />
              <span>Student Activity Center, Ground Floor</span>
            </p>
            <p className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#FFD43B] shrink-0" />
              <span>UPI, Cards & Campus Cash Accepted</span>
            </p>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} CampusBite. All rights reserved.</p>
          <p>Built for faster campus dining — Tap. Order. Eat.</p>
        </div>
      </div>
    </footer>
  );
}
