import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { googleEnabled, googleRedirectUri } from "@/lib/google";

export async function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login", req.url));
  const next = new URL(req.url).searchParams.get("next") ?? "/dashboard";
  const state = randomBytes(24).toString("base64url");
  // state anti-CSRF + destination après connexion, dans un cookie httpOnly de courte durée
  (await cookies()).set("g_oauth", JSON.stringify({ state, next }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth/google", maxAge: 600,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email",
    state,
    prompt: "select_account",
  }).toString();
  return NextResponse.redirect(url);
}
