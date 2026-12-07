import crypto from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { apiError, apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { hashPassword } from "@/lib/auth/session";
import { resetPasswordSchema } from "@/lib/validations/schemas";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = resetPasswordSchema.parse(body);

    const tokenHash = crypto
      .createHash("sha256")
      .update(parsed.token)
      .digest("hex");

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return apiError("Reset token is invalid or has expired", 400);
    }

    const passwordHash = await hashPassword(parsed.password);

    await prisma.$transaction([
      prisma.user.update({
        where: { email: record.email },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    return apiSuccess({
      message: "Password updated successfully. You can now sign in.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
