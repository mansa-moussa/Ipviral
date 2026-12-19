"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/actions";
import { currentSession, endSession, hashPassword, logEvent, pendingMfa, requireUser, revokeSessions, startMfa, startSession, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailReady, securityEmail } from "@/lib/email";
import { isBootstrapAdmin } from "@/lib/env";
import { clearRateLimit, rateLimit } from "@/lib/ratelimit";
import { clientInfo } from "@/lib/request";
import { checkSecondFactor, consumeCode, consumeReset, findReset, sendCode, sendResetLink } from "@/lib/security/codes";
import { safeNext } from "@/lib/security/next";
import { checkNewPassword } from "@/lib/security/password";

const MIN = 60_000;
const WAIT = "Trop de tentatives. Réessayez dans quelques minutes.";
const BAD = "Email ou mot de passe incorrect.";
const emailSchema = z.string().trim().toLowerCase().max(254).email();
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ip } = await clientInfo();
  if (!(await rateLimit(`register:${ip}`, 12, 60 * MIN))) return { error: WAIT };
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: "Adresse email invalide." };
  if (fd.get("cgu") !== "on") return { error: "Acceptez les conditions d'utilisation pour créer votre compte." };
  const password = str(fd, "password");
  const weak = await checkNewPassword(password, email.data);
  if (weak) return { error: weak };
  const exists = { error: "Un compte existe déjà avec cette adresse. Connectez-vous ou réinitialisez votre mot de passe." };
  if (await db.user.findUnique({ where: { email: email.data } })) return exists;
  const user = await db.user
    .create({ data: { email: email.data, passwordHash: await hashPassword(password), passwordChangedAt: new Date() } })
    .catch(() => null); // deux inscriptions simultanées avec la même adresse
  if (!user) return exists;
  await startSession(user.id, "SIGNUP");
  const next = safeNext(fd.get("next"));
  const sent = emailReady() ? await sendCode(user.id, "VERIFY_EMAIL", user.email) : "failed";
  redirect(sent === "sent" ? `/verification?next=${encodeURIComponent(next)}` : next);
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const email = emailSchema.safeParse(fd.get("email"));
  const password = str(fd, "password");
  if (!email.success || !password || password.length > 200) return { error: BAD };
  const { ip } = await clientInfo();
  const pair = `login:${ip}:${email.data}`;
  const [byPair, byIp, byEmail] = await Promise.all([rateLimit(pair, 6, 15 * MIN), rateLimit(`login:${ip}`, 40, 15 * MIN), rateLimit(`login:${email.data}`, 60, 60 * MIN)]);
  if (!byPair || !byIp || !byEmail) return { error: WAIT };
  const user = await db.user.findUnique({ where: { email: email.data } });
  if (!(await verifyPassword(password, user?.passwordHash)) || !user || user.deletedAt) {
    if (user && !user.deletedAt) await logEvent(user.id, "LOGIN_FAILED");
    return { error: BAD };
  }
  await clearRateLimit(pair);
  const next = safeNext(fd.get("next"));
  if (user.totpEnabledAt) {
    await startMfa(user.id, next, "LOGIN");
    redirect("/login/code");
  }
  await startSession(user.id, "LOGIN");
  redirect(next);
}

/** Deuxième étape : code de l'application ou code de secours. */
export async function mfaAction(_: FormState, fd: FormData): Promise<FormState> {
  const pending = await pendingMfa();
  if (!pending) redirect(`/login?error=${encodeURIComponent("Connexion expirée, recommencez.")}`);
  const { user, next, via } = pending;
  if (!(await rateLimit(`mfa:${user.id}`, 8, 15 * MIN))) return { error: WAIT };
  const ok = await checkSecondFactor(user, str(fd, "code"));
  if (!ok) return { error: "Code incorrect ou déjà utilisé." };
  await clearRateLimit(`mfa:${user.id}`);
  await startSession(user.id, via);
  if (ok === "recovery") {
    await logEvent(user.id, "RECOVERY_USED");
    const left = await db.recoveryCode.count({ where: { userId: user.id, usedAt: null } });
    await securityEmail(user.email, "Un code de secours a été utilisé", [`Une connexion vient d'utiliser un de vos codes de secours. Il vous en reste ${left}.`]);
  }
  redirect(safeNext(next));
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

export async function forgotAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!emailReady()) return { error: "L'envoi d'emails est momentanément indisponible. Contactez le support pour récupérer votre compte." };
  const email = emailSchema.safeParse(fd.get("email"));
  if (!email.success) return { error: "Adresse email invalide." };
  const { ip } = await clientInfo();
  if (!(await rateLimit(`forgot:${ip}`, 10, 60 * MIN))) return { error: WAIT };
  // Au-delà de 3 demandes par heure on n'envoie plus rien, sans le dire : la réponse est la même pour tout le monde.
  if (await rateLimit(`forgot:${email.data}`, 3, 60 * MIN)) {
    const user = await db.user.findUnique({ where: { email: email.data } });
    // Sans attendre l'envoi : le temps de réponse ne doit pas révéler si le compte existe.
    if (user && !user.deletedAt) void sendResetLink(user).catch((e) => console.error("[reset]", e));
  }
  return { ok: `Si un compte existe pour ${email.data}, un lien vient de partir. Il est valable 30 minutes. Pensez à regarder dans les indésirables.` };
}

export async function resetAction(_: FormState, fd: FormData): Promise<FormState> {
  const { ip } = await clientInfo();
  if (!(await rateLimit(`reset:${ip}`, 20, 60 * MIN))) return { error: WAIT };
  const token = str(fd, "token");
  const row = token ? await findReset(token) : null;
  if (!row || row.user.deletedAt || row.email !== row.user.email) return { error: "Ce lien a expiré ou a déjà servi. Demandez-en un nouveau." };
  const password = str(fd, "password");
  if (password !== str(fd, "confirm")) return { error: "Les deux mots de passe ne sont pas identiques." };
  const weak = await checkNewPassword(password, row.email);
  if (weak) return { error: weak };
  const passwordHash = await hashPassword(password);
  if (!(await consumeReset(token))) return { error: "Ce lien a déjà servi. Demandez-en un nouveau." };
  await db.user.update({ where: { id: row.userId }, data: { passwordHash, passwordChangedAt: new Date(), emailVerifiedAt: row.user.emailVerifiedAt ?? new Date() } });
  await revokeSessions(row.userId);
  await logEvent(row.userId, "PASSWORD_RESET");
  await securityEmail(row.email, "Votre mot de passe a été changé", ["Le mot de passe de votre compte IPviral vient d'être changé. Tous les appareils ont été déconnectés."]);
  redirect("/login?ok=mot-de-passe");
}

export async function verifyEmailAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/verification");
  if (!user.emailVerifiedAt) {
    const r = await consumeCode(user.id, "VERIFY_EMAIL", str(fd, "code"));
    if ("error" in r) return { error: r.error };
    if (r.email !== user.email) return { error: "Ce code ne correspond pas à votre adresse actuelle. Demandez-en un nouveau." };
    await db.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    await logEvent(user.id, "EMAIL_VERIFIED");
    // Adresse administrateur confirmée : nouvelle session, avec les droits et la durée d'un compte admin.
    if (isBootstrapAdmin(user.email)) await startSession(user.id, "LOGIN");
  }
  redirect(safeNext(fd.get("next")));
}

export async function resendCodeAction(): Promise<FormState> {
  const s = await currentSession();
  if (!s) return { error: "Reconnectez-vous." };
  if (s.user.emailVerifiedAt) return { ok: "Votre adresse est déjà confirmée." };
  if (!(await rateLimit(`resend:${s.userId}`, 6, 60 * MIN))) return { error: WAIT };
  const r = await sendCode(s.userId, "VERIFY_EMAIL", s.user.email);
  if (r === "wait") return { error: "Un code vient de partir. Attendez une minute avant d'en demander un autre." };
  if (r === "failed") return { error: "L'email n'a pas pu partir. Réessayez dans un instant." };
  return { ok: "Nouveau code envoyé." };
}
