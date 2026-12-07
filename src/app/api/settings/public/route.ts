import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { getCanteenSettings } from "@/services/settings.service";

export async function GET() {
  try {
    const settings = await getCanteenSettings();
    return apiSuccess({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
