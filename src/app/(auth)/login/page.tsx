"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UtensilsCrossed, Mail, Lock, ArrowRight, ArrowLeft, AlertCircle } from "lucide-react";
import { loginSchema } from "@/lib/validations/schemas";
import type { z } from "zod";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/Button";

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshUser, showToast, googleOAuthEnabled } = useApp();
  const [serverError, setServerError] = useState<string | null>(() => {
    const err = searchParams.get("error");
    if (err === "google_not_configured") {
      return "Google OAuth is not configured yet. Sign in with email and password or set GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET.";
    }
    if (err) return "Sign-in could not be completed. Please try again.";
    return null;
  });

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setServerError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setServerError(json.error || "Invalid email or password");
        return;
      }

      await refreshUser();
      showToast(`Welcome back, ${json.data.user.name}!`, "success");
      const redirectParam = searchParams.get("redirect");
      const target =
        redirectParam && redirectParam.startsWith("/")
          ? redirectParam
          : json.data.redirectTo;
      router.push(target);
      router.refresh();
    } catch {
      setServerError("Network error. Please try again.");
    }
  };

  const fillDemo = (email: string, password: string) => {
    setValue("email", email, { shouldValidate: true });
    setValue("password", password, { shouldValidate: true });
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
              Welcome back
            </h1>
            <p className="text-sm text-[#777777] mt-1">
              Sign in to order meals, track pickups, or manage the canteen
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
                htmlFor="email"
                className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="student@campusbite.edu"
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
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="password"
                  className="block text-xs font-bold uppercase tracking-wider text-[#555555]"
                >
                  Password
                </label>
                <Link
                  href="/forgot-password"
                  className="text-xs font-semibold text-[#171717] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="••••••••"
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
              Sign In
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          {googleOAuthEnabled && (
            <>
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#ECECE6]" />
                <span className="shrink mx-3 text-xs text-[#777777]">or</span>
                <div className="flex-grow border-t border-[#ECECE6]" />
              </div>

              <a
                href="/api/auth/google"
                className="w-full h-11 rounded-xl border border-[#E5E5DC] bg-white hover:bg-[#FAFAF7] flex items-center justify-center gap-2.5 text-sm font-semibold text-[#171717] transition"
              >
                Continue with Google
              </a>
            </>
          )}

          {/* Quick Seeded Demo Accounts for evaluation */}
          <div className="pt-4 border-t border-[#F0F0E8]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#777777] mb-2.5">
              Quick Fill Seeded Accounts
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo("aarav@campusbite.edu", "Student@123")}
                className="px-2.5 py-2 rounded-xl bg-[#FAFAF7] hover:bg-[#FFF3BF] border border-[#ECECE6] text-xs font-semibold text-[#171717] cursor-pointer transition"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillDemo("kitchen@campusbite.edu", "Kitchen@123")}
                className="px-2.5 py-2 rounded-xl bg-[#FAFAF7] hover:bg-[#FFF3BF] border border-[#ECECE6] text-xs font-semibold text-[#171717] cursor-pointer transition"
              >
                Kitchen
              </button>
              <button
                type="button"
                onClick={() => fillDemo("admin@campusbite.edu", "Admin@123")}
                className="px-2.5 py-2 rounded-xl bg-[#FAFAF7] hover:bg-[#FFF3BF] border border-[#ECECE6] text-xs font-semibold text-[#171717] cursor-pointer transition"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="text-center text-sm text-[#555555]">
            New to CampusBite?{" "}
            <Link
              href="/register"
              className="font-bold text-[#171717] hover:underline"
            >
              Create a student account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAFAF7]" />}>
      <LoginFormContent />
    </Suspense>
  );
}
