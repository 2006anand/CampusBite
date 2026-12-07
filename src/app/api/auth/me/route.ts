import { apiSuccess, handleApiError } from "@/lib/auth/api-helpers";
import { getSessionUser } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await getSessionUser();
    const googleOAuthEnabled = Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
    );
    return apiSuccess({ user, googleOAuthEnabled });
  } catch (err) {
    return handleApiError(err);
  }
}
