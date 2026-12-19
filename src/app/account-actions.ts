"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { z } from "zod";
import type { FormState } from "@/app/actions";
import { endSession, hashPassword, logEvent, RECENT_MS, requireSession, revokeSessions, verifyPassword } from "@/lib/auth";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { emailReady, securityEmail, sendEmail } from "@/lib/email";
import { appUrl } from "@/lib/env";
import { clearRateLimit, rateLimit } from "@/lib/ratelimit";
import { checkSecondFactor, consumeCode, newRecoveryCodes, sendCode } from "@/lib/security/codes";
import { checkNewPassword } from "@/lib/security/password";
import { newTotpSecret, totpUri, verifyTotp } from "@/lib/security/totp";
import { isWorldCountry } from "@/lib/world";

const HOME = "/dashboard/compte";
const MIN = 60_000;
const str = (fd: FormData, k: string) => String(fd.get(k) ?? "");
const refresh = () => revalidatePath("/dashboard", "layout");

/**
 * Preuve d'identité avant toute action sensible : mot de passe (ou connexion Google de moins de 15 minutes
 * pour un compte sans mot de passe), plus le code de double authentification si elle est active.
 */
async function prove(fd: FormData) {
  const session = await requireSession(HOME);
  const user = await db.user.findUniqueOrThrow({ where: { id: session.userId } });
  const key = `prove:${user.id}`;
  if (!(await rateLimit(key, 8, 15 * MIN))) return { error: "Trop de tentatives. Réessayez dans quelques minutes." };
  if (user.passwordHash) {
    if (!(await verifyPassword(str(fd, "password"), user.passwordHash))) return { error: "Mot de passe actuel incorrect." };
  } else if (Date.now() - session.createdAt.getTime() > RECENT_MS) {
    return { error: "Par sécurité, confirmez d'abord votre identité avec Google." };
  }
  if (user.totpEnabledAt && !(await checkSecondFactor(user, str(fd, "code")))) return { error: "Code de double authentification incorrect ou déjà utilisé." };
  await clearRateLimit(key);
  return { user, session };
}

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const { userId } = await requireSession(HOME);
  const name = str(fd, "name").replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 60);
  const country = str(fd, "country");
  await db.user.update({ where: { id: userId }, data: { name: name || null, country: isWorldCountry(country) ? country : null } });
  refresh();
  redirect(`${HOME}?ok=profil`);
}

export async function startEmailChangeAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!emailReady()) return { error: "Le changement d'adresse est momentanément indisponible : nous ne pouvons pas envoyer le code de confirmation." };
  const email = z.string().trim().toLowerCase().max(254).email().safeParse(fd.get("email"));
  if (!email.success) return { error: "Adresse email invalide." };
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (email.data === p.user.email) return { error: "C'est déjà votre adresse." };
  if (await db.user.findUnique({ where: { email: email.data } })) return { error: "Cette adresse ne peut pas être utilisée." };
  if (!(await rateLimit(`newmail:${p.user.id}`, 5, 60 * MIN))) return { error: "Trop de demandes. Réessayez dans une heure." };
  const r = await sendCode(p.user.id, "CHANGE_EMAIL", email.data);
  if (r === "wait") return { error: "Un code vient de partir. Attendez une minute avant d'en demander un autre." };
  if (r === "failed") return { error: "L'email n'a pas pu partir vers cette adresse. Vérifiez-la et réessayez." };
  refresh();
  return { ok: `Code envoyé à ${email.data}.` };
}

export async function confirmEmailChangeAction(_: FormState, fd: FormData): Promise<FormState> {
  const session = await requireSession(HOME);
  const r = await consumeCode(session.userId, "CHANGE_EMAIL", str(fd, "code"));
  if ("error" in r) return { error: r.error };
  const old = session.user.email;
  try {
    await db.user.update({ where: { id: session.userId }, data: { email: r.email, emailVerifiedAt: new Date() } });
  } catch {
    return { error: "Cette adresse ne peut pas être utilisée." };
  }
  // Les liens de mot de passe oublié partis vers l'ancienne adresse ne doivent plus marcher.
  await db.authCode.deleteMany({ where: { userId: session.userId } });
  await revokeSessions(session.userId, session.id);
  await logEvent(session.userId, "EMAIL_CHANGED");
  await securityEmail(old, "L'adresse de votre compte a changé", [`Votre compte IPviral utilise maintenant l'adresse ${r.email}.`]);
  refresh();
  redirect(`${HOME}?ok=email`);
}

export async function cancelEmailChangeAction() {
  const { userId } = await requireSession(HOME);
  await db.authCode.deleteMany({ where: { userId, kind: "CHANGE_EMAIL" } });
  refresh();
}

export async function changePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const { user: me } = await requireSession(HOME);
  const next = str(fd, "next");
  if (next !== str(fd, "confirm")) return { error: "Les deux nouveaux mots de passe ne sont pas identiques." };
  const weak = await checkNewPassword(next, me.email);
  if (weak) return { error: weak };
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (p.user.passwordHash && (await verifyPassword(next, p.user.passwordHash))) return { error: "Choisissez un mot de passe différent de l'actuel." };
  await db.user.update({ where: { id: p.user.id }, data: { passwordHash: await hashPassword(next), passwordChangedAt: new Date() } });
  await db.authCode.deleteMany({ where: { userId: p.user.id, kind: "RESET_PASSWORD" } });
  await revokeSessions(p.user.id, p.session.id);
  await logEvent(p.user.id, "PASSWORD_CHANGED");
  await securityEmail(p.user.email, "Votre mot de passe a été changé", ["Le mot de passe de votre compte IPviral vient d'être changé. Vos autres appareils ont été déconnectés."]);
  refresh();
  redirect(`${HOME}?ok=mot-de-passe`);
}

// ---------- Double authentification ----------

export type TotpState = { error?: string; qr?: string; secret?: string; codes?: string[] } | undefined;

export async function startTotpAction(_: TotpState, fd: FormData): Promise<TotpState> {
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (p.user.totpEnabledAt) return { error: "La double authentification est déjà active." };
  const secret = newTotpSecret();
  await db.user.update({ where: { id: p.user.id }, data: { totpSecretEnc: encrypt(secret), totpLastStep: null } });
  const qr = await QRCode.toDataURL(totpUri(secret, p.user.email, "IPviral"), { margin: 1, width: 220, errorCorrectionLevel: "M" });
  return { qr, secret };
}

export async function confirmTotpAction(_: FormState | TotpState, fd: FormData): Promise<TotpState> {
  const { userId } = await requireSession(HOME);
  if (!(await rateLimit(`totp:${userId}`, 10, 15 * MIN))) return { error: "Trop de tentatives. Réessayez dans quelques minutes." };
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.totpSecretEnc || user.totpEnabledAt) return { error: "Recommencez l'activation depuis le début." };
  const step = verifyTotp(decrypt(user.totpSecretEnc), str(fd, "code").replace(/\s/g, ""), null);
  if (step === null) return { error: "Code incorrect. Vérifiez que l'heure de votre téléphone est réglée automatiquement." };
  const on = await db.user.updateMany({ where: { id: userId, totpEnabledAt: null }, data: { totpEnabledAt: new Date(), totpLastStep: step } });
  if (!on.count) return { error: "La double authentification est déjà active." };
  const codes = await newRecoveryCodes(userId);
  await logEvent(userId, "TOTP_ON");
  await securityEmail(user.email, "Double authentification activée", ["Votre compte demande maintenant un code de votre application à chaque connexion."]);
  return { codes };
}

export async function disableTotpAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  await db.$transaction([
    db.user.update({ where: { id: p.user.id }, data: { totpEnabledAt: null, totpSecretEnc: null, totpLastStep: null } }),
    db.recoveryCode.deleteMany({ where: { userId: p.user.id } }),
  ]);
  await logEvent(p.user.id, "TOTP_OFF");
  await securityEmail(p.user.email, "Double authentification désactivée", ["Votre compte ne demande plus de code à la connexion."]);
  refresh();
  redirect(`${HOME}?ok=2fa-off`);
}

export async function renewRecoveryAction(_: TotpState, fd: FormData): Promise<TotpState> {
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (!p.user.totpEnabledAt) return { error: "Activez d'abord la double authentification." };
  return { codes: await newRecoveryCodes(p.user.id) };
}

// ---------- Appareils, Google, notifications ----------

export async function revokeSessionAction(fd: FormData) {
  const { userId } = await requireSession(HOME);
  await db.session.deleteMany({ where: { id: str(fd, "id"), userId } });
  refresh();
}

export async function revokeOthersAction() {
  const s = await requireSession(HOME);
  await revokeSessions(s.userId, s.id);
  await logEvent(s.userId, "SESSIONS_REVOKED");
  refresh();
}

/** Première étape : preuve d'identité. Le passage chez Google n'est accepté que pour cette session, pendant 10 minutes. */
export async function linkGoogleAction(_: { error?: string; go?: string } | undefined, fd: FormData): Promise<{ error?: string; go?: string }> {
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  await db.authCode.deleteMany({ where: { userId: p.user.id, kind: "LINK_GOOGLE" } });
  await db.authCode.create({ data: { userId: p.user.id, kind: "LINK_GOOGLE", email: p.user.email, codeHash: p.session.id, expiresAt: new Date(Date.now() + 10 * MIN) } });
  return { go: "/api/auth/google?lier=1" };
}

export async function unlinkGoogleAction(_: FormState, fd: FormData): Promise<FormState> {
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (!p.user.passwordHash) return { error: "Créez d'abord un mot de passe, sinon vous ne pourriez plus vous connecter." };
  await db.user.update({ where: { id: p.user.id }, data: { googleId: null } });
  await logEvent(p.user.id, "GOOGLE_UNLINKED");
  refresh();
  redirect(`${HOME}?ok=google-off`);
}

export async function notificationsAction(_: FormState, fd: FormData): Promise<FormState> {
  const { userId } = await requireSession(HOME);
  await db.user.update({ where: { id: userId }, data: { notifyExpiry: fd.get("expiry") === "on", notifyLogin: fd.get("login") === "on" } });
  refresh();
  return { ok: "Préférences enregistrées." };
}

// ---------- Suppression du compte ----------

/** Efface les données personnelles. Les commandes restent, sans nom ni adresse, pour la comptabilité. */
export async function deleteAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  if (str(fd, "confirm").trim().toUpperCase() !== "SUPPRIMER") return { error: "Écrivez SUPPRIMER pour confirmer." };
  const p = await prove(fd);
  if ("error" in p) return { error: p.error };
  if (p.user.role === "ADMIN") return { error: "Un compte administrateur ne peut pas être supprimé ici." };
  const id = p.user.id;
  const open = await db.order.count({ where: { userId: id, status: "PAID", fulfillment: { not: "DONE" } } });
  if (open) return { error: "Une commande payée est encore en livraison. Attendez sa réception avant de supprimer le compte." };
  await db.$transaction([
    db.session.deleteMany({ where: { userId: id } }),
    db.authCode.deleteMany({ where: { userId: id } }),
    db.recoveryCode.deleteMany({ where: { userId: id } }),
    db.securityEvent.deleteMany({ where: { userId: id } }),
    db.supportMessage.deleteMany({ where: { OR: [{ userId: id }, { email: p.user.email }] } }),
    db.proxy.updateMany({ where: { userId: id, status: "ACTIVE" }, data: { status: "SUSPENDED" } }),
    db.user.update({
      where: { id },
      data: {
        email: `supprime.${id}@compte.invalid`, name: null, country: null, passwordHash: null, googleId: null,
        totpSecretEnc: null, totpEnabledAt: null, totpLastStep: null, emailVerifiedAt: null, notifyExpiry: false, notifyLogin: false, deletedAt: new Date(),
      },
    }),
  ]);
  await sendEmail({ to: p.user.email, subject: "Votre compte IPviral est supprimé", html: `<p>Vos données personnelles ont été effacées et vos IP ne sont plus accessibles.</p><p>Si ce n'est pas vous, <a href="${appUrl()}/support">écrivez au support</a>.</p>` });
  await endSession();
  redirect("/login?ok=supprime");
}
