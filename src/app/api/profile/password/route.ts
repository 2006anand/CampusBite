import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { hashPassword, requireAuth, verifyPassword } from "@/lib/auth/session";
import { changePasswordSchema } from "@/lib/validations/schemas";

export async function PATCH(request: Request) {
  try {
    const authUser = await requireAuth();
    const body = await request.json();
    const parsed = changePasswordSchema.parse(body);

    const dbUser = await prisma.user.findUnique({
      where: { id: authUser.id },
      select: { id: true, passwordHash: true },
    });

    if (!dbUser || !dbUser.passwordHash) {
      return apiError(
        "Password updates are only available for password-based accounts.",
        400
      );
    }

    const isValidCurrent = await verifyPassword(
      parsed.currentPassword,
      dbUser.passwordHash
    );
    if (!isValidCurrent) {
      return apiError("Current password is incorrect", 401);
    }

    const newHash = await hashPassword(parsed.newPassword);
    await prisma.user.update({
      where: { id: authUser.id },
      data: { passwordHash: newHash },
    });

    await prisma.auditLog.create({
      data: {
        actorId: authUser.id,
        action: "PASSWORD_CHANGED",
        entityType: "User",
        entityId: authUser.id,
      },
    });

    return apiSuccess({ updated: true });
  } catch (err) {
    return handleApiError(err);
  }
}
