import { cache } from "react";
import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "crypto";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { emailReady, securityEmail } from "./email";
import { isBootstrapAdmin } from "./env";
import { clientInfo } from "./request";
import { deviceLabel } from "./security/device";

const prod = process.env.NODE_ENV === "production";
// Préfixe __Host : le navigateur refuse ce cookie s'il ne vient pas exactement de notre site, en HTTPS.
const COOKIE = prod ? "__Host-ipv_session" : "ipv_session";
const MFA_COOKIE = prod ? "__Host-ipv_mfa" : "ipv_mfa";
const DAY = 24 * 3600 * 1000;
const SESSION_MS = 30 * DAY;
const ADMIN_SESSION_MS = 3 * DAY;
const IDLE_MS = 14 * DAY;
/** Au-delà, une action sensible redemande une preuve d'identité aux comptes sans mot de passe. */
export const RECENT_MS = 15 * 60_000;
const COOKIE_OPTS = { httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/" };

const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET manquant ou trop court (32+ caractères)");
  return new TextEncoder().encode(s);
};
export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export const hashPassword = (p: string) => bcrypt.hash(p, 12);
let decoy: Promise<string> | null = null;
/** Même durée de calcul que le compte existe ou non : le temps de réponse ne révèle rien. */
export async function verifyPassword(p: string, h: string | null | undefined) {
  const ok = await bcrypt.compare(p.slice(0, 200), h ?? (await (decoy ??= hashPassword("compte inexistant"))));
  return !!h && ok;
}

export type EventType =
  | "SIGNUP" | "LOGIN" | "LOGIN_GOOGLE" | "LOGIN_FAILED" | "PASSWORD_CHANGED" | "PASSWORD_RESET" | "EMAIL_VERIFIED" | "EMAIL_CHANGED"
  | "TOTP_ON" | "TOTP_OFF" | "RECOVERY_USED" | "GOOGLE_LINKED" | "GOOGLE_UNLINKED" | "SESSIONS_REVOKED";

export async function logEvent(userId: string, type: EventType) {
  await db.securityEvent.create({ data: { userId, type, ...(await clientInfo()) } });
}

/** Ouvre une session : jeton aléatoire chez le client, empreinte seulement en base. */
export async function startSession(userId: string, type: "SIGNUP" | "LOGIN" | "LOGIN_GOOGLE") {
  const { ip, userAgent } = await clientInfo();
  let user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (user.deletedAt) throw new Error("Compte supprimé");
  if (user.role !== "ADMIN" && (await canBootstrapAdmin(user))) user = await db.user.update({ where: { id: userId }, data: { role: "ADMIN" } });

  const jar = await cookies();
  const previous = jar.get(COOKIE)?.value;
  if (previous) await db.session.deleteMany({ where: { tokenHash: sha256(previous) } });

  const token = randomBytes(32).toString("base64url");
  const ttl = user.role === "ADMIN" ? ADMIN_SESSION_MS : SESSION_MS;
  const past = await db.securityEvent.findMany({ where: { userId, type: { in: ["SIGNUP", "LOGIN", "LOGIN_GOOGLE"] } }, orderBy: { createdAt: "desc" }, take: 50, select: { userAgent: true } });
  await db.session.create({ data: { userId, tokenHash: sha256(token), ip, userAgent, expiresAt: new Date(Date.now() + ttl) } });
  await db.securityEvent.create({ data: { userId, type, ip, userAgent } });
  jar.set(COOKIE, token, { ...COOKIE_OPTS, maxAge: ttl / 1000 });
  jar.set(MFA_COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });

  const device = deviceLabel(userAgent);
  if (past.length && user.notifyLogin && !past.some((e) => deviceLabel(e.userAgent) === device))
    await securityEmail(user.email, "Nouvelle connexion à votre compte", [`Votre compte vient d'être ouvert depuis un nouvel appareil : ${device}.`, `Adresse IP : ${ip}.`]);
}

/**
 * L'adresse de ADMIN_EMAILS devient administrateur, mais seulement si elle est prouvée (code reçu par email ou Google).
 * Exception : premier démarrage d'un site sans service d'email et sans aucun administrateur.
 */
async function canBootstrapAdmin(u: { email: string; emailVerifiedAt: Date | null }) {
  if (!isBootstrapAdmin(u.email)) return false;
  if (u.emailVerifiedAt) return true;
  return !emailReady() && (await db.user.count({ where: { role: "ADMIN" } })) === 0;
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: sha256(token) } });
  // Un cookie __Host n'est effacé que si l'ordre porte les mêmes attributs, d'où set et non delete.
  jar.set(COOKIE, "", { ...COOKIE_OPTS, maxAge: 0 });
}

/** Une seule lecture par requête, même si layout et page la demandent. */
export const currentSession = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: { select: { id: true, email: true, role: true, name: true, emailVerifiedAt: true, totpEnabledAt: true, deletedAt: true } } },
  });
  const now = Date.now();
  if (!s || s.user.deletedAt || s.expiresAt.getTime() < now || s.lastSeenAt.getTime() < now - IDLE_MS) return null;
  // Une écriture toutes les 10 minutes au plus.
  if (s.lastSeenAt.getTime() < now - 10 * 60_000) await db.session.updateMany({ where: { id: s.id }, data: { lastSeenAt: new Date() } });
  return s;
});

export const currentUser = async () => (await currentSession())?.user ?? null;

export async function requireSession(next = "/dashboard") {
  const s = await currentSession();
  if (!s) redirect(`/login?next=${encodeURIComponent(next)}`);
  return s;
}
export const requireUser = async (next = "/dashboard") => (await requireSession(next)).user;

export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (u.role !== "ADMIN") redirect("/dashboard");
  return u;
}

/** Coupe toutes les sessions d'un compte, sauf éventuellement celle en cours. */
export const revokeSessions = (userId: string, exceptId?: string) =>
  db.session.deleteMany({ where: { userId, ...(exceptId ? { id: { not: exceptId } } : {}) } });

// ---------- Deuxième étape de connexion ----------

/** Identité prouvée une première fois, code encore attendu : jeton signé de 10 minutes, sans aucun accès au compte. */
export async function startMfa(userId: string, next: string, via: "LOGIN" | "LOGIN_GOOGLE") {
  const token = await new SignJWT({ next, via, purpose: "mfa" }).setProtectedHeader({ alg: "HS256" }).setSubject(userId).setIssuedAt().setExpirationTime("10m").sign(secret());
  (await cookies()).set(MFA_COOKIE, token, { ...COOKIE_OPTS, maxAge: 600 });
}

export async function pendingMfa() {
  const token = (await cookies()).get(MFA_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    if (payload.purpose !== "mfa" || !payload.sub) return null;
    const user = await db.user.findUnique({ where: { id: payload.sub } });
    // Un mot de passe changé entre-temps annule la connexion en cours.
    if (!user || user.deletedAt || (user.passwordChangedAt && user.passwordChangedAt.getTime() > (payload.iat ?? 0) * 1000 + 1000)) return null;
    return { user, next: String(payload.next ?? "/dashboard"), via: payload.via === "LOGIN_GOOGLE" ? ("LOGIN_GOOGLE" as const) : ("LOGIN" as const) };
  } catch {
    return null;
  }
}
