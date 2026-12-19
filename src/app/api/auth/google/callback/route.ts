import { timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { currentSession, logEvent, startMfa, startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { securityEmail } from "@/lib/email";
import { appUrl } from "@/lib/env";
import { G_COOKIE, G_COOKIE_PATH, googleEnabled, googleRedirectUri } from "@/lib/google";
import { safeNext } from "@/lib/security/next";

const go = (path: string) => NextResponse.redirect(new URL(path, appUrl()));
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
type Saved = { state: string; verifier: string; link: string | null; next: string };

function readSaved(raw: string | undefined): Saved | null {
  try { return JSON.parse(raw ?? ""); } catch { return null; }
}

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const saved = readSaved(jar.get(G_COOKIE)?.value);
  jar.delete({ name: G_COOKIE, path: G_COOKIE_PATH });
  const fail = (msg: string) => go(`${saved?.link ? "/dashboard/compte" : "/login"}?error=${encodeURIComponent(msg)}`);
  if (!googleEnabled()) return fail("Connexion Google indisponible.");
  const state = params.get("state");
  if (!saved?.state || !state || !same(saved.state, state)) return fail("Connexion Google expirée, réessayez.");
  const code = params.get("code");
  if (!code) return fail("Connexion Google annulée.");

  let info: { sub: string; email?: string; email_verified?: boolean; name?: string };
  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      signal: AbortSignal.timeout(10_000),
      body: new URLSearchParams({
        code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: googleRedirectUri(), grant_type: "authorization_code", code_verifier: saved.verifier,
      }),
    });
    if (!tokenRes.ok) throw new Error(`token ${tokenRes.status}`);
    const { access_token } = await tokenRes.json();
    // Le profil est lu directement chez Google avec le jeton obtenu par notre serveur : rien ne passe par le navigateur.
    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` }, signal: AbortSignal.timeout(10_000) });
    if (!infoRes.ok) throw new Error(`userinfo ${infoRes.status}`);
    info = await infoRes.json();
  } catch (e) {
    console.error("[google]", e);
    return fail("Google n'a pas répondu, réessayez.");
  }
  if (!info.sub || !info.email || !info.email_verified) return fail("Adresse Google non vérifiée.");
  const email = info.email.toLowerCase();
  const owner = await db.user.findUnique({ where: { googleId: info.sub } });

  if (saved.link) {
    const s = await currentSession();
    if (!s || s.userId !== saved.link) return fail("Session expirée, reconnectez-vous.");
    const proof = await db.authCode.deleteMany({ where: { userId: s.userId, kind: "LINK_GOOGLE", codeHash: s.id, expiresAt: { gt: new Date() } } });
    if (!proof.count) return fail("Confirmez d'abord votre mot de passe, puis associez Google.");
    if (owner && owner.id !== s.userId) return fail("Ce compte Google est déjà associé à un autre compte IPviral.");
    if (!owner) {
      await db.user.update({ where: { id: s.userId }, data: { googleId: info.sub } });
      await logEvent(s.userId, "GOOGLE_LINKED");
      await securityEmail(s.user.email, "Compte Google associé", [`Le compte Google ${email} peut maintenant ouvrir votre compte IPviral.`]);
    }
    return go("/dashboard/compte?ok=google");
  }

  let user = owner;
  let created = false;
  if (!user) {
    const byEmail = await db.user.findUnique({ where: { email } });
    if (byEmail?.googleId) return fail("Ce compte est associé à un autre compte Google.");
    if (byEmail?.emailVerifiedAt) {
      user = await db.user.update({ where: { id: byEmail.id }, data: { googleId: info.sub } });
    } else if (byEmail) {
      // Adresse jamais prouvée : quelqu'un d'autre a pu ouvrir ce compte avec l'adresse de la victime.
      // Google prouve qui en est le titulaire ; tout accès posé avant est retiré.
      [, , user] = await db.$transaction([
        db.session.deleteMany({ where: { userId: byEmail.id } }),
        db.recoveryCode.deleteMany({ where: { userId: byEmail.id } }),
        db.user.update({
          where: { id: byEmail.id },
          data: { googleId: info.sub, emailVerifiedAt: new Date(), passwordHash: null, totpSecretEnc: null, totpEnabledAt: null, totpLastStep: null },
        }),
      ]);
    } else {
      user = await db.user.create({ data: { email, googleId: info.sub, emailVerifiedAt: new Date(), name: info.name?.slice(0, 60) ?? null } });
      created = true;
    }
  } else if (!user.emailVerifiedAt && user.email === email) {
    user = await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  }
  const next = safeNext(saved.next);
  if (user.totpEnabledAt) {
    await startMfa(user.id, next, "LOGIN_GOOGLE");
    return go("/login/code");
  }
  await startSession(user.id, created ? "SIGNUP" : "LOGIN_GOOGLE");
  return go(next);
}
