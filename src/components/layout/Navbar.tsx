"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  UtensilsCrossed,
  ShoppingBag,
  Menu as MenuIcon,
  X,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";
import { getDashboardPathForRole } from "@/lib/auth/jwt";

export function Navbar() {
  const pathname = usePathname();
  const { user, cart, setCartDrawerOpen, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: "Home" },
    { href: "/menu", label: "Menu" },
    { href: "/#how-it-works", label: "How It Works" },
    { href: "/about", label: "About" },
  ];

  const dashboardHref = user ? getDashboardPathForRole(user.role) : "/login";

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#ECECE6] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-[#FFD43B] flex items-center justify-center shadow-xs">
            <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
          </div>
          <div className="leading-none">
            <span className="font-extrabold text-lg tracking-tight text-[#171717] block">
              CampusBite
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#777777]">
              Tap. Order. Eat.
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {navLinks.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : link.href.startsWith("/#")
                ? false
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#FFF3BF] text-[#171717] font-semibold"
                    : "text-[#555555] hover:text-[#171717] hover:bg-[#FAFAF7]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label="Open cart"
            className="relative inline-flex items-center gap-2 px-3.5 h-10 rounded-xl border border-[#E5E5DC] bg-white hover:bg-[#FAFAF7] text-sm font-semibold text-[#171717] transition cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Cart</span>
            {(cart?.itemCount ?? 0) > 0 && (
              <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-[#FFD43B] text-[#171717] text-xs font-bold">
                {cart?.itemCount}
              </span>
            )}
          </button>

          {user ? (
            <>
              <Link href={dashboardHref}>
                <Button variant="dark" size="sm" className="h-10">
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </Button>
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                aria-label="Logout"
                title="Sign out"
                className="p-2.5 rounded-xl text-[#777777] hover:bg-[#FAFAF7] hover:text-[#DC2626] transition cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <>
              <Link href="/login?portal=admin">
                <Button variant="ghost" size="sm" className="h-10">
                  <ShieldCheck className="w-4 h-4" />
                  Admin
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="ghost" size="sm" className="h-10">
                  Login
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm" className="h-10">
                  Get Started
                </Button>
              </Link>
            </>
          )}
        </div>

        {/* Mobile actions */}
        <div className="flex md:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label="Open cart"
            className="relative p-2 rounded-xl border border-[#E5E5DC] bg-white text-[#171717]"
          >
            <ShoppingBag className="w-5 h-5" />
            {(cart?.itemCount ?? 0) > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#FFD43B] text-[#171717] text-[11px] font-bold flex items-center justify-center">
                {cart?.itemCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="p-2 rounded-xl hover:bg-[#FAFAF7] text-[#171717]"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <MenuIcon className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#ECECE6] bg-white px-4 py-4 space-y-2">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#242424] hover:bg-[#FAFAF7]"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-[#ECECE6] flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  <Button variant="dark" className="w-full">
                    Go to Dashboard ({user.name})
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                >
                  Logout
                </Button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  <Button variant="outline" className="w-full">
                    Login
                  </Button>
                </Link>
                <Link
                  href="/login?portal=admin"
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  <Button variant="dark" className="w-full">
                    <ShieldCheck className="w-4 h-4" />
                    Admin Login
                  </Button>
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="w-full"
                >
                  <Button variant="primary" className="w-full">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
