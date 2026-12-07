"use client";

import React, { useState } from "react";
import Link from "next/link";
import { UtensilsCrossed, Mail, KeyRound, CheckCircle2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useApp } from "@/components/providers/AppProvider";

export default function ForgotPasswordPage() {
  const { showToast } = useApp();
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devTokenNotice, setDevTokenNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Could not process request");
        return;
      }
      if (json.data?.devResetToken) {
        setDevTokenNotice(json.data.devResetToken);
        setToken(json.data.devResetToken);
      }
      setStep("reset");
      showToast("Password reset token generated", "info");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "Reset failed");
        return;
      }
      setStep("done");
      showToast("Password updated successfully!", "success");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAF7] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <Link href="/" className="flex items-center justify-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-xl bg-[#FFD43B] flex items-center justify-center shadow-xs">
            <UtensilsCrossed className="w-5 h-5 text-[#171717]" />
          </div>
          <span className="font-extrabold text-xl tracking-tight text-[#171717]">
            CampusBite
          </span>
        </Link>

        <div className="bg-white rounded-3xl border border-[#ECECE6] shadow-sm p-7 sm:p-8 space-y-6">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#555555] hover:text-[#171717]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Login
          </Link>

          {step === "request" && (
            <form onSubmit={handleRequestReset} className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#171717]">
                  Reset your password
                </h1>
                <p className="text-sm text-[#777777] mt-1">
                  Enter your account email to receive a password reset token.
                </p>
              </div>
              {error && (
                <p className="text-xs text-[#DC2626] bg-red-50 p-3 rounded-xl border border-red-200">
                  {error}
                </p>
              )}
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campusbite.edu"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm focus:outline-none focus:ring-2 focus:ring-[#FFD43B]"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Send Reset Link
              </Button>
            </form>
          )}

          {step === "reset" && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#171717]">
                  Enter new password
                </h1>
                <p className="text-sm text-[#777777] mt-1">
                  Paste your reset token and choose a new password.
                </p>
              </div>
              {devTokenNotice && (
                <div className="p-3 rounded-xl bg-[#FFF3BF] text-xs text-[#171717]">
                  <strong>Dev mode token:</strong> Auto-filled for local testing.
                </div>
              )}
              {error && (
                <p className="text-xs text-[#DC2626] bg-red-50 p-3 rounded-xl border border-red-200">
                  {error}
                </p>
              )}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  Reset Token
                </label>
                <input
                  type="text"
                  required
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl border border-[#E5E5DC] text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#555555] mb-1.5">
                  New Password
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#777777] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-[#E5E5DC] text-sm"
                  />
                </div>
              </div>
              <Button type="submit" className="w-full" size="lg" loading={loading}>
                Update Password
              </Button>
            </form>
          )}

          {step === "done" && (
            <div className="text-center space-y-4 py-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#16A34A] mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-extrabold text-[#171717]">
                Password Updated
              </h1>
              <p className="text-sm text-[#555555]">
                Your password has been reset securely. You can now sign in.
              </p>
              <Link href="/login" className="block">
                <Button className="w-full" size="lg">
                  Continue to Login
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
