import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";

const toggleStudentSchema = z.object({
  isActive: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const { id } = await context.params;
    const body = await request.json();
    const parsed = toggleStudentSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id, role: "STUDENT" },
      data: { isActive: parsed.isActive },
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: parsed.isActive ? "STUDENT_ACTIVATED" : "STUDENT_DEACTIVATED",
        entityType: "User",
        entityId: id,
      },
    });

    return apiSuccess({ student: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
