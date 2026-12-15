import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AuthError } from "@/lib/auth/session";
import { isRetryableTransactionError } from "@/lib/db/prisma";
import { CartError } from "@/services/cart.service";
import { OrderError } from "@/services/order.service";
import { PaymentError } from "@/lib/payments/state-machine";
import { logEvent } from "@/lib/utils/logger";

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function apiError(
  message: string,
  status = 400,
  details?: unknown
) {
  return NextResponse.json(
    { success: false, error: message, ...(details ? { details } : {}) },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (
    err instanceof AuthError ||
    err instanceof CartError ||
    err instanceof OrderError ||
    err instanceof PaymentError
  ) {
    return apiError(
      err.message,
      err.status,
      err instanceof PaymentError && err.code ? { code: err.code } : undefined
    );
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return apiError(
      firstIssue?.message ?? "Invalid input data",
      400,
      err.issues.map((i) => ({ path: i.path.join("."), message: i.message }))
    );
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      return apiError("A record with this unique value already exists", 409);
    }
    if (err.code === "P2025") {
      return apiError("Requested record was not found", 404);
    }
    if (err.code === "P2003") {
      return apiError("Invalid reference to related record", 400);
    }
    if (err.code === "P2034") {
      return apiError("Concurrent operation conflict, please retry", 409);
    }
  }
  if (isRetryableTransactionError(err)) {
    return apiError("Concurrent operation conflict, please retry", 409);
  }
  if (err instanceof Error) {
    logEvent("error", "API_UNHANDLED_ERROR", { message: err.message });
    return apiError(err.message || "Internal server error", 500);
  }
  return apiError("Internal server error", 500);
}
