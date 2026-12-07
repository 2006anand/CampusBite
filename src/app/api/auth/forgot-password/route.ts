import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { forgotPasswordSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { logEvent } from "@/lib/utils/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`forgot:${ip}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many requests. Please try again later.", 429);
    }

    const body = await request.json();
    const parsed = forgotPasswordSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true, email: true, isActive: true },
    });

    let devResetToken: string | undefined;

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(32).toString("hex");
      const tokenHash = crypto
        .createHash("sha256")
        .update(rawToken)
        .digest("hex");

      await prisma.passwordResetToken.create({
        data: {
          email: user.email,
          tokenHash,
          expiresAt: new Date(Date.now() + 30 * 60 * 1000),
        },
      });

      logEvent("info", "PASSWORD_RESET_REQUESTED", { userId: user.id });

      if (process.env.NODE_ENV !== "production") {
        devResetToken = rawToken;
      }
    }

    return apiSuccess({
      message:
        "If an active account exists with that email, a password reset link has been generated.",
      ...(devResetToken ? { devResetToken } : {}),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
