import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import {
  getDashboardPathForRole,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth/session";
import { loginSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { logEvent } from "@/lib/utils/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many login attempts. Please wait a few minutes.", 429);
    }

    const body = await request.json();
    const parsed = loginSchema.parse(body);

    const user = await prisma.user.findUnique({
      where: { email: parsed.email },
    });

    if (!user || !user.passwordHash) {
      return apiError("Invalid email or password", 401);
    }

    if (!user.isActive) {
      return apiError(
        "Your account has been deactivated. Contact the canteen admin.",
        403
      );
    }

    const valid = await verifyPassword(parsed.password, user.passwordHash);
    if (!valid) {
      return apiError("Invalid email or password", 401);
    }

    await setSessionCookie({
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    logEvent("info", "USER_LOGIN", { userId: user.id, role: user.role });

    return apiSuccess({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        phone: user.phone,
        image: user.image,
      },
      redirectTo: getDashboardPathForRole(user.role),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
