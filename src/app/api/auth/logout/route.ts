import { apiSuccess } from "@/lib/auth/api-helpers";
import { clearSessionCookie } from "@/lib/auth/session";

export async function POST() {
  await clearSessionCookie();
  return apiSuccess({ loggedOut: true });
}
