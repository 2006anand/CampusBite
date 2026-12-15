import React from "react";
import type { Metadata } from "next";
import { LoginFormClient } from "@/components/auth/LoginFormClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ portal?: string; redirect?: string; error?: string }>;
}) {
  const params = await searchParams;
  const isAdminPortal =
    params.portal === "admin" ||
    Boolean(params.redirect?.startsWith("/admin")) ||
    Boolean(params.redirect?.startsWith("/kitchen"));

  return (
    <LoginFormClient
      initialMode={isAdminPortal ? "admin" : "student"}
      redirectPath={params.redirect}
      authError={params.error}
    />
  );
}
