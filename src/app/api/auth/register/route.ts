import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import {
  getDashboardPathForRole,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth/session";
import { registerSchema } from "@/lib/validations/schemas";
import { checkRateLimit, getClientIp } from "@/lib/utils/rate-limit";
import { logEvent } from "@/lib/utils/logger";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`register:${ip}`, 10, 15 * 60 * 1000);
    if (!rl.allowed) {
      return apiError("Too many registration attempts. Please try again later.", 429);
    }

    const body = await request.json();
    const parsed = registerSchema.parse(body);

    const existing = await prisma.user.findUnique({
      where: { email: parsed.email },
      select: { id: true },
    });

    if (existing) {
      return apiError("An account with this email already exists", 409);
    }

    const passwordHash = await hashPassword(parsed.password);
    const user = await prisma.user.create({
      data: {
        name: parsed.name,
        email: parsed.email,
        phone: parsed.phone || null,
        passwordHash,
        role: "STUDENT",
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        image: true,
      },
    });

    await setSessionCookie({
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    logEvent("info", "USER_REGISTERED", { userId: user.id, role: user.role });

    return apiSuccess(
      {
        user,
        redirectTo: getDashboardPathForRole(user.role),
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
