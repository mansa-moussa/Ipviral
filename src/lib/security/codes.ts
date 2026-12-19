import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "crypto";
import { sha256 } from "../auth";
import { decrypt } from "../crypto";
import { db } from "../db";
import { codeEmail, emailReady, lastEmailFailure, sendEmail } from "../email";
import { appUrl } from "../env";
import { verifyTotp } from "./totp";

const CODE_MS = 15 * 60_000;
const RESET_MS = 30 * 60_000;
const MAX_ATTEMPTS = 5;
export type CodeKind = "VERIFY_EMAIL" | "CHANGE_EMAIL";

function hmac(s: string) {
  const key = process.env.AUTH_SECRET;
  if (!key) throw new Error("AUTH_SECRET manquant");
  return createHmac("sha256", key).update(s).digest("hex");
}
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

const MAIL: Record<CodeKind, [string, string]> = {
  VERIFY_EMAIL: ["Votre code de vérification IPviral", "Saisissez ce code pour confirmer votre adresse email."],
  CHANGE_EMAIL: ["Confirmez votre nouvelle adresse IPviral", "Saisissez ce code dans vos paramètres pour utiliser cette adresse avec votre compte."],
};

/** Envoie un code à 6 chiffres. Le précédent ne marche plus. */
export async function sendCode(userId: string, kind: CodeKind, email: string): Promise<"sent" | "wait" | "failed"> {
  const recent = await db.authCode.findFirst({ where: { userId, kind, createdAt: { gt: new Date(Date.now() - 45_000) } } });
  if (recent) return "wait";
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.authCode.deleteMany({ where: { userId, kind } });
  const row = await db.authCode.create({ data: { userId, kind, email, codeHash: hmac(`${userId}:${kind}:${code}`), expiresAt: new Date(Date.now() + CODE_MS) } });
  if (await codeEmail(email, ...MAIL[kind], code)) return "sent";
  await db.authCode.deleteMany({ where: { id: row.id } });
  return "failed";
}

/** Vérifie un code : 5 essais, une seule utilisation. Retourne l'adresse concernée. */
export async function consumeCode(userId: string, kind: CodeKind, code: string): Promise<{ email: string } | { error: string }> {
  const row = await db.authCode.findFirst({ where: { userId, kind, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!row) return { error: "Ce code a expiré. Demandez-en un nouveau." };
  // L'essai est compté avant la comparaison : des requêtes simultanées ne contournent pas la limite.
  const tried = await db.authCode.updateMany({ where: { id: row.id, usedAt: null, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
  if (!tried.count) return { error: "Trop d'essais avec ce code. Demandez-en un nouveau." };
  if (!same(row.codeHash, hmac(`${userId}:${kind}:${code.replace(/\s/g, "")}`))) return { error: "Code incorrect." };
  const used = await db.authCode.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
  return used.count ? { email: row.email } : { error: "Ce code a déjà servi." };
}

/** Adresse en attente de confirmation, s'il y en a une. */
export const pendingEmailChange = async (userId: string) =>
  (await db.authCode.findFirst({ where: { userId, kind: "CHANGE_EMAIL", usedAt: null, expiresAt: { gt: new Date() } }, select: { email: true } }))?.email ?? null;

/**
 * Faut-il confirmer l'adresse avant d'acheter ? Non si l'envoi d'emails est en panne ou absent :
 * un problème technique chez nous ne doit pas empêcher un client de payer.
 */
export async function mustVerifyEmail(u: { emailVerifiedAt: Date | null }) {
  if (u.emailVerifiedAt || !emailReady()) return false;
  const fail = await lastEmailFailure();
  return !fail || Date.now() - Date.parse(fail.at) > 24 * 3600_000;
}

// ---------- Mot de passe oublié ----------

export async function sendResetLink(user: { id: string; email: string }) {
  const token = randomBytes(32).toString("base64url");
  await db.authCode.deleteMany({ where: { userId: user.id, kind: "RESET_PASSWORD" } });
  await db.authCode.create({ data: { userId: user.id, kind: "RESET_PASSWORD", email: user.email, codeHash: sha256(token), expiresAt: new Date(Date.now() + RESET_MS) } });
  const url = `${appUrl()}/nouveau-mot-de-passe?token=${token}`;
  if (process.env.NODE_ENV !== "production") console.log("[email:dev] lien", url);
  await sendEmail({
    to: user.email,
    subject: "Choisissez un nouveau mot de passe",
    html: `<p>Vous avez demandé à changer le mot de passe de votre compte IPviral.</p><p style="margin:24px 0"><a href="${url}" style="background:#0a55ff;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 22px;border-radius:10px;display:inline-block">Choisir un mot de passe</a></p><p>Ce lien marche une seule fois, pendant 30 minutes. Si vous n'avez rien demandé, ignorez cet email : votre mot de passe ne change pas.</p>`,
  });
}

const resetWhere = (token: string) => ({ kind: "RESET_PASSWORD", codeHash: sha256(token), usedAt: null, expiresAt: { gt: new Date() } });
export const findReset = (token: string) => db.authCode.findFirst({ where: resetWhere(token), include: { user: true } });
/** Consomme le lien : un seul appel peut réussir. */
export const consumeReset = async (token: string) => (await db.authCode.updateMany({ where: resetWhere(token), data: { usedAt: new Date() } })).count === 1;

// ---------- Double authentification ----------

const RC_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // sans 0, o, 1, l, i

/** Crée 10 codes de secours et remplace les anciens. Ils ne sont montrés qu'une fois. */
export async function newRecoveryCodes(userId: string): Promise<string[]> {
  const codes = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => RC_ALPHABET[randomInt(RC_ALPHABET.length)]).join(""));
  await db.$transaction([
    db.recoveryCode.deleteMany({ where: { userId } }),
    db.recoveryCode.createMany({ data: codes.map((c) => ({ userId, codeHash: hmac(`${userId}:recovery:${c}`) })) }),
  ]);
  return codes.map((c) => `${c.slice(0, 5)} ${c.slice(5)}`);
}

/** Accepte le code de l'application ou un code de secours. Chacun ne sert qu'une fois. */
export async function checkSecondFactor(user: { id: string; totpSecretEnc: string | null; totpLastStep: number | null }, input: string): Promise<"totp" | "recovery" | null> {
  const code = input.replace(/\s/g, "");
  if (/^\d{6}$/.test(code)) {
    if (!user.totpSecretEnc) return null;
    const step = verifyTotp(decrypt(user.totpSecretEnc), code, user.totpLastStep);
    if (step === null) return null;
    const ok = await db.user.updateMany({ where: { id: user.id, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] }, data: { totpLastStep: step } });
    return ok.count ? "totp" : null;
  }
  const recovery = input.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (recovery.length !== 10) return null;
  const used = await db.recoveryCode.updateMany({ where: { userId: user.id, usedAt: null, codeHash: hmac(`${user.id}:recovery:${recovery}`) }, data: { usedAt: new Date() } });
  return used.count ? "recovery" : null;
}
