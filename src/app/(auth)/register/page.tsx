"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  UtensilsCrossed,
  User,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import type { z } from "zod";
import { registerSchema } from "@/lib/validations/schemas";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser, showToast, googleOAuthEnabled } = useApp();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error || "Registration failed");
        return;
      }

      await refreshUser();
      showToast("Account created! Welcome to CampusBite.", "success");
      router.push(json.data.redirectTo || "/student/dashboard");
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[#FFD43B] flex items-center justify-center shadow-xs">
            <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
          </div>
          <div>
            <span className="font-extrabold text-xl tracking-tight text-[#171717] block leading-none">
              CampusBite
            </span>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-[#777777]">
              Tap. Order. Eat.
            </span>
          </div>
        </Link>

        <div className="bg-white rounded-3xl border border-[#ECECE6] shadow-sm p-7 sm:p-8 space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#171717]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Home
          </Link>

          <div className="text-center">
            <h1 className="text-2xl font-extrabold text-[#171717]">
              Create student account
            </h1>
            <p className="text-sm text-[#777777] mt-1">
              Order ahead and skip the campus canteen rush
            </p>
          </div>

          {serverError && (
            <div
              role="alert"
              className="p-3.5 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-sm text-[#DC2626]"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label
                htmlFor="name"
                className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="name"
                  type="text"
                  placeholder="Aarav Sharma"
                  {...register("name")}
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              {errors.name && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
              >
                Campus Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@college.edu"
                  {...register("email")}
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              {errors.email && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {errors.email.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
              >
                Phone Number (Optional)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="phone"
                  type="tel"
                  placeholder="+91 98765 43210"
                  {...register("phone")}
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              {errors.phone && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {errors.phone.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
              >
                Password (min 8 characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Create a strong password"
                  {...register("password")}
                  className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                />
              </div>
              {errors.password && (
                <p className="text-xs text-[#DC2626] mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              className="w-full"
              size="lg"
              loading={isSubmitting}
            >
              Create Account
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {googleOAuthEnabled && (
            <a
              href="/api/auth/google"
              className="w-full h-11 rounded-xl border border-[#E5E5DC] bg-white hover:bg-[#FAFAF7] flex items-center justify-center gap-2 text-sm font-semibold text-[#171717] transition"
            >
              Continue with Google
            </a>
          )}

          <p className="text-center text-sm text-[#555555]">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-bold text-[#171717] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
