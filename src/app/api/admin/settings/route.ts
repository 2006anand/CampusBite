import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { requireRole } from "@/lib/auth/session";
import { canteenSettingsSchema } from "@/lib/validations/schemas";
import { getCanteenSettings, updateCanteenSettings } from "@/services/settings.service";

export async function GET() {
  try {
    await requireRole(["ADMIN"]);
    const settings = await getCanteenSettings();
    return apiSuccess({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireRole(["ADMIN"]);
    const body = await request.json();
    const parsed = canteenSettingsSchema.parse(body);
    const settings = await updateCanteenSettings(admin.id, {
      ...parsed,
      announcementText: parsed.announcementText || null,
    });
    return apiSuccess({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
