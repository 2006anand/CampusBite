import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getPublicOrigin } from "@/lib/utils/origin";
import {
  getDashboardPathForRole,
  setSessionCookie,
} from "@/lib/auth/session";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("cb_oauth_state")?.value;

  if (!code || !state || !savedState || state !== savedState) {
    return NextResponse.redirect(
      new URL("/login?error=oauth_state_invalid", request.url)
    );
  }

  cookieStore.delete("cb_oauth_state");

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const appUrl = getPublicOrigin(request);

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/login?error=google_not_configured", request.url)
    );
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_token_failed", request.url)
      );
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_token_missing", request.url)
      );
    }

    const profileRes = await fetch(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!profileRes.ok) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_profile_failed", request.url)
      );
    }

    const profile = (await profileRes.json()) as {
      id: string;
      email: string;
      name?: string;
      picture?: string;
    };

    if (!profile.email) {
      return NextResponse.redirect(
        new URL("/login?error=oauth_email_missing", request.url)
      );
    }

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: profile.name || email.split("@")[0],
          email,
          image: profile.picture || null,
          role: "STUDENT",
          oauthAccounts: {
            create: {
              provider: "google",
              providerAccountId: profile.id,
            },
          },
        },
      });
    } else if (!user.isActive) {
      return NextResponse.redirect(
        new URL("/login?error=account_disabled", request.url)
      );
    } else {
      await prisma.oAuthAccount.upsert({
        where: {
          provider_providerAccountId: {
            provider: "google",
            providerAccountId: profile.id,
          },
        },
        update: {},
        create: {
          userId: user.id,
          provider: "google",
          providerAccountId: profile.id,
        },
      });
    }

    await setSessionCookie({
      userId: user.id,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    return NextResponse.redirect(
      new URL(getDashboardPathForRole(user.role), request.url)
    );
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=oauth_unexpected", request.url)
    );
  }
}
