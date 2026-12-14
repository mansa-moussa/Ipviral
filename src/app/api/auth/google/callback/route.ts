import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { isBootstrapAdmin } from "@/lib/env";
import { googleEnabled, googleRedirectUri } from "@/lib/google";

const fail = (req: Request, msg: string) => NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(msg)}`, req.url));
const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

export async function GET(req: Request) {
  if (!googleEnabled()) return fail(req, "Connexion Google indisponible");
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const saved = (() => { try { return JSON.parse(jar.get("g_oauth")?.value ?? ""); } catch { return null; } })();
  jar.delete({ name: "g_oauth", path: "/api/auth/google" });
  if (!saved || !params.get("state") || saved.state !== params.get("state")) return fail(req, "Session Google expirée, réessayez");
  const code = params.get("code");
  if (!code) return fail(req, "Connexion Google annulée");

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: googleRedirectUri(), grant_type: "authorization_code" }),
  });
  if (!tokenRes.ok) return fail(req, "Échec de la connexion Google");
  const { access_token } = await tokenRes.json();
  // userinfo est appelé directement chez Google avec le jeton obtenu côté serveur : pas besoin de vérifier la signature de l'id_token.
  const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${access_token}` } });
  if (!infoRes.ok) return fail(req, "Échec de la connexion Google");
  const info = (await infoRes.json()) as { sub: string; email?: string; email_verified?: boolean };
  if (!info.email || !info.email_verified) return fail(req, "Adresse Google non vérifiée");
  const email = info.email.toLowerCase();

  let user = await db.user.findUnique({ where: { googleId: info.sub } });
  if (!user) {
    const byEmail = await db.user.findUnique({ where: { email } });
    // Email vérifié par Google => on peut rattacher le compte existant.
    user = byEmail
      ? await db.user.update({ where: { id: byEmail.id }, data: { googleId: info.sub } })
      : await db.user.create({ data: { email, googleId: info.sub, role: isBootstrapAdmin(email) ? "ADMIN" : "USER" } });
  }
  if (user.role !== "ADMIN" && isBootstrapAdmin(user.email)) await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  await startSession(user.id);
  return NextResponse.redirect(new URL(safeNext(saved.next), req.url));
}
