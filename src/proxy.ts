import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  getDashboardPathForRole,
} from "@/lib/auth/jwt";

const PROTECTED_PREFIXES = ["/student", "/admin", "/kitchen", "/checkout"];
const AUTH_PAGES = ["/login", "/register", "/forgot-password"];

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthPage = AUTH_PAGES.some((page) => pathname.startsWith(page));

  if (!isProtected && !isAuthPage) {
    return NextResponse.next();
  }

  // Break any redirect loop when a session cookie is valid JWT but user is deactivated/missing in DB
  if (isAuthPage && searchParams.get("session_invalid") === "1") {
    const response = NextResponse.next();
    response.cookies.delete(SESSION_COOKIE_NAME);
    return response;
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (isProtected && !session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (session) {
    if (isAuthPage) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }

    if (pathname.startsWith("/admin") && session.role !== "ADMIN") {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }

    if (
      pathname.startsWith("/kitchen") &&
      session.role !== "KITCHEN" &&
      session.role !== "ADMIN"
    ) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }

    if (
      (pathname.startsWith("/student") || pathname.startsWith("/checkout")) &&
      session.role !== "STUDENT" &&
      session.role !== "ADMIN"
    ) {
      return NextResponse.redirect(
        new URL(getDashboardPathForRole(session.role), request.url)
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/student/:path*",
    "/admin/:path*",
    "/kitchen/:path*",
    "/checkout/:path*",
    "/login",
    "/register",
    "/forgot-password",
  ],
};
