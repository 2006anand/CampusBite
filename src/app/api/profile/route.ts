import { prisma } from "@/lib/db/prisma";
import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireAuth, setSessionCookie } from "@/lib/auth/session";
import { updateProfileSchema } from "@/lib/validations/schemas";

export async function PATCH(request: Request) {
  try {
    const authUser = await requireAuth();
    const body = await request.json();
    const parsed = updateProfileSchema.parse(body);

    const updated = await prisma.user.update({
      where: { id: authUser.id },
      data: {
        name: parsed.name,
        phone: parsed.phone || null,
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
      userId: updated.id,
      role: updated.role,
      email: updated.email,
      name: updated.name,
    });

    return apiSuccess({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
