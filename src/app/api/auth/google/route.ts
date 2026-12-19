import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentSession } from "@/lib/auth";
import { appUrl } from "@/lib/env";
import { G_COOKIE, G_COOKIE_PATH, googleEnabled, googleRedirectUri } from "@/lib/google";
import { safeNext } from "@/lib/security/next";

export async function GET(req: Request) {
  if (!googleEnabled()) return NextResponse.redirect(new URL("/login", appUrl()));
  const params = new URL(req.url).searchParams;
  // « lier » : associer Google au compte déjà ouvert, au lieu de se connecter.
  const link = params.get("lier") === "1" ? ((await currentSession())?.userId ?? null) : null;
  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  (await cookies()).set(G_COOKIE, JSON.stringify({ state, verifier, link, next: safeNext(params.get("next")) }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: G_COOKIE_PATH, maxAge: 600,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return NextResponse.redirect(url);
}
