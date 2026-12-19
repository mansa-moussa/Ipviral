"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { z } from "zod";
import { logEvent, requireAdmin, requireUser, revokeSessions } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";
import { completeManualRenewal, completeReplacement, deliverManualIp, fulfillOrder, replaceProxy, startCheckout } from "@/lib/orders";
import { setPrices, setSupport } from "@/lib/settings";
import { securityEmail, sendEmail } from "@/lib/email";
import { encrypt } from "@/lib/crypto";
import { syncBalances } from "@/lib/providers";
import { rateLimit } from "@/lib/ratelimit";
import { mustVerifyEmail } from "@/lib/security/codes";

export type FormState = { error?: string; ok?: string } | undefined;

export async function checkoutAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/dashboard/buy");
  if (!(await rateLimit(`checkout:${user.id}`, 10, 10 * 60_000))) return { error: "Trop de commandes en peu de temps, patientez quelques minutes." };
  const countryCode = String(fd.get("country") ?? "");
  if (await mustVerifyEmail(user)) {
    const back = new URLSearchParams(["country", "city", "quantity", "days", "clean"].flatMap((k) => (fd.get(k) ? [[k, String(fd.get(k))]] : [])));
    redirect(`/verification?next=${encodeURIComponent(`/dashboard/buy?${back}`)}`);
  }
  let url: string;
  try {
    url = await startCheckout({
      user, type: "NEW", countryCode, quantity: Number(fd.get("quantity")), durationDays: Number(fd.get("days")),
      city: String(fd.get("city") ?? "") || null, cleanIp: fd.get("clean") === "1",
    });
  } catch (e) {
    console.error(e);
    await notePaymentError(e);
    return { error: clientError(e, user.role === "ADMIN") };
  }
  redirect(url);
}

/** Garde la dernière erreur de la passerelle pour l'afficher dans l'admin (les logs Render ne sont pas toujours lus). */
async function notePaymentError(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  if (!msg.startsWith("Moneroo")) return;
  const value = JSON.stringify({ at: new Date().toISOString(), message: msg.slice(0, 1500) });
  await db.setting.upsert({ where: { key: "payment.lastError" }, update: { value }, create: { key: "payment.lastError", value } }).catch(() => {});
}

function clientError(e: unknown, isAdmin = false): string {
  const msg = e instanceof Error ? e.message : "";
  if (isAdmin && msg) return msg;
  // Les erreurs techniques (passerelle, base de données, réseau) restent dans les logs, le client voit un message simple.
  if (!msg || msg.startsWith("Moneroo") || (e as Error).constructor !== Error) return "Le paiement n'a pas pu démarrer. Réessayez dans un instant ou contactez le support.";
  return msg;
}

export async function renewAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit(`checkout:${user.id}`, 10, 10 * 60_000))) return { error: "Trop de demandes, patientez quelques minutes." };
  if (await mustVerifyEmail(user)) redirect(`/verification?next=${encodeURIComponent("/dashboard/proxies")}`);
  let url: string;
  try {
    url = await startCheckout({ user, type: "RENEW", countryCode: "", quantity: 1, durationDays: Number(fd.get("days")), targetProxyId: String(fd.get("proxyId")) });
  } catch (e) {
    console.error(e);
    await notePaymentError(e);
    return { error: clientError(e, user.role === "ADMIN") };
  }
  redirect(url);
}

export async function replaceAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!(await rateLimit(`replace:${user.id}`, 3, 60 * 60_000))) return { error: "Trop de demandes de remplacement." };
  let r: "done" | "pending";
  try {
    r = await replaceProxy(user.id, String(fd.get("proxyId")), String(fd.get("reason") ?? ""));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erreur" };
  }
  revalidatePath("/dashboard", "layout");
  return { ok: r === "done" ? "IP remplacée. Vos nouveaux identifiants sont affichés." : "Demande enregistrée. Votre nouvelle IP arrive sous 24 h, par email et ici." };
}

// ---------- Admin ----------

export async function adminRetryAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("orderId"));
  // Relance manuelle : on remet le compteur pour ne pas être bloqué par la limite d'essais auto.
  await db.order.updateMany({ where: { id, status: "PAID", fulfillment: "FAILED" }, data: { fulfillmentTries: 0 } });
  await fulfillOrder(id);
  revalidatePath("/admin", "layout");
}

export async function adminSetProxyStatusAction(fd: FormData) {
  await requireAdmin();
  const status = String(fd.get("status"));
  if (status !== "ACTIVE" && status !== "SUSPENDED") return;
  await db.proxy.update({ where: { id: String(fd.get("proxyId")) }, data: { status } });
  revalidatePath("/admin", "layout");
}

const vipSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  countryCode: z.string().trim().min(2).max(5),
  ipAddress: z.string().trim().regex(/^(\d{1,3}\.){3}\d{1,3}$|^[0-9a-fA-F:]+$/, "IP invalide"),
  httpPort: z.coerce.number().int().min(1).max(65535),
  socksPort: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1),
  password: z.string().min(1),
  expiresAt: z.coerce.date(),
  providerRef: z.string().trim().default(""),
});

export async function adminAssignVipAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = vipSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const { email, providerRef, ...p } = parsed.data;
  const user = await db.user.findUnique({ where: { email } });
  if (!user) return { error: "Aucun client avec cet email." };
  await db.proxy.create({ data: { ...p, password: encrypt(p.password), userId: user.id, source: "MANUAL", isVip: true, externalOrderId: providerRef || "manual" } });
  revalidatePath("/admin", "layout");
  return { ok: `IP ${p.ipAddress} attribuée à ${email}.` };
}


// ---------- Pool de comptes fournisseurs ----------

const accountsSchema = z.object({
  provider: z.enum(["IPROYAL", "PROXYWING"]),
  keys: z.string().trim().min(4, "Collez au moins une clé API"),
  priority: z.coerce.number().int().min(0).max(1000),
  creditsExpireAt: z.string().trim().optional(),
});

/** Ajoute un ou plusieurs comptes d'un coup : une clé API par ligne. Libellés et soldes automatiques. */
export async function adminAddAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = accountsSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" · ") };
  const { provider, priority } = parsed.data;
  const keys = [...new Set(parsed.data.keys.split(/[\s,;]+/).map((k) => k.trim()).filter((k) => k.length >= 4))];
  if (keys.length > 100) return { error: "100 clés au maximum par ajout." };
  const expiry = parsed.data.creditsExpireAt ? new Date(parsed.data.creditsExpireAt + "T23:59:59Z") : null;
  if (expiry && Number.isNaN(expiry.getTime())) return { error: "Date d'expiration invalide." };

  const prefix = provider === "IPROYAL" ? "IPRoyal" : "ProxyWing";
  const existing = await db.providerAccount.findMany({ where: { label: { startsWith: prefix + "-" } }, select: { label: true } });
  let n = existing.reduce((m, a) => Math.max(m, Number(a.label.slice(prefix.length + 1)) || 0), 0);
  const cost = provider === "IPROYAL" ? (await getCatalog()).plans.find((p) => p.days === 30)?.priceUsd ?? 4 : 1.38;
  const added: string[] = [], skipped: string[] = [];
  for (const key of keys) {
    const apiKeyHash = createHash("sha256").update(key).digest("hex");
    if (await db.providerAccount.findUnique({ where: { apiKeyHash } })) { skipped.push(`…${key.slice(-4)} déjà présente`); continue; }
    const label = `${prefix}-${String(++n).padStart(2, "0")}`;
    await db.providerAccount.create({
      data: { label, provider, apiKeyEnc: encrypt(key), apiKeyHash, balanceUsd: 0, costPerIpMonthUsd: cost, lowBalanceUsd: 5, priority, creditsExpireAt: expiry },
    });
    added.push(label);
  }
  // Lecture immédiate du vrai solde de chaque compte (valide aussi les clés).
  const results = await syncBalances();
  revalidatePath("/admin", "layout");
  const failed = results.filter((r) => added.includes(r.label) && r.error).map((r) => `${r.label} : ${r.error}`);
  const ok = results.filter((r) => added.includes(r.label) && !r.error).map((r) => `${r.label} (${r.balance} $)`);
  const parts = [ok.length && `Ajoutés : ${ok.join(", ")}.`, failed.length && `Clé à vérifier : ${failed.join(" ; ")}.`, skipped.length && `Ignorées : ${skipped.join(", ")}.`].filter(Boolean).join(" ");
  if (!added.length) return { error: parts || "Aucune clé ajoutée." };
  return failed.length ? { error: parts } : { ok: parts };
}

export async function adminUpdateAccountAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  const op = String(fd.get("op"));
  if (op === "toggle") {
    const acc = await db.providerAccount.findUniqueOrThrow({ where: { id } });
    await db.providerAccount.update({
      where: { id },
      data: acc.isActive ? { isActive: false, autoDisabled: false, disabledReason: "Désactivé manuellement" } : { isActive: true, autoDisabled: false, disabledReason: null },
    });
  } else if (op === "expiry") {
    const v = String(fd.get("creditsExpireAt") ?? "");
    const d = v ? new Date(v + "T23:59:59Z") : null;
    if (!d || !Number.isNaN(d.getTime())) await db.providerAccount.update({ where: { id }, data: { creditsExpireAt: d } });
  } else if (op === "priority") {
    const priority = Number(fd.get("priority"));
    if (Number.isInteger(priority) && priority >= 0) await db.providerAccount.update({ where: { id }, data: { priority } });
  }
  revalidatePath("/admin", "layout");
}

export async function adminSyncBalancesAction() {
  await requireAdmin();
  await syncBalances();
  revalidatePath("/admin", "layout");
}

// ---------- Options payantes & livraisons manuelles ----------

export async function adminSetPricesAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const plans: Record<number, number> = {}, city: Record<number, number> = {}, clean: Record<number, number> = {};
  for (const [k, v] of fd.entries()) {
    const m = /^(plan|city|clean)_(\d+)$/.exec(k);
    if (m) ({ plan: plans, city, clean })[m[1] as "plan" | "city" | "clean"][Number(m[2])] = Number(v);
  }
  const all = [...Object.values(plans), ...Object.values(city), ...Object.values(clean)];
  if (!all.every((n) => Number.isInteger(n) && n >= 0 && n <= 1_000_000)) return { error: "Montants invalides (entiers en FCFA)." };
  await setPrices({ plans, city, clean });
  revalidatePath("/", "layout");
  return { ok: "Prix enregistrés. Le site les affiche immédiatement." };
}

export async function adminSyncCatalogAction(): Promise<void> {
  await requireAdmin();
  await getCatalog({ force: true }).catch((e) => console.error("[catalogue]", e));
  revalidatePath("/", "layout");
}

const manualSchema = z.object({
  orderId: z.string().min(1),
  ipAddress: z.string().trim().regex(/^(\d{1,3}\.){3}\d{1,3}$|^[0-9a-fA-F:]+$/, "IP invalide"),
  httpPort: z.coerce.number().int().min(1).max(65535),
  socksPort: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1),
  password: z.string().min(1),
  ref: z.string().trim().optional(),
});

export async function adminDeliverManualAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = manualSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const { orderId, ...creds } = parsed.data;
  try {
    await deliverManualIp(orderId, creds);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erreur" };
  }
  revalidatePath("/admin", "layout");
  return { ok: `IP ${creds.ipAddress} livrée.` };
}

export async function adminCompleteRenewalAction(fd: FormData) {
  await requireAdmin();
  await completeManualRenewal(String(fd.get("orderId")));
  revalidatePath("/admin", "layout");
}

export async function adminCompleteReplacementAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = manualSchema.omit({ orderId: true }).extend({ requestId: z.string().min(1) }).safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const { requestId, ...creds } = parsed.data;
  try {
    await completeReplacement(requestId, creds);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erreur" };
  }
  revalidatePath("/admin", "layout");
  return { ok: `Nouvelle IP ${creds.ipAddress} livrée au client.` };
}

// ---------- Clients, messages, réglages ----------

/** Client qui a perdu son téléphone et ses codes de secours : l'admin retire la double authentification. */
export async function adminResetTotpAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(fd.get("userId"));
  const user = await db.user.findUnique({ where: { id } });
  if (!user || user.role === "ADMIN") return { error: "Compte non concerné." };
  await db.$transaction([
    db.user.update({ where: { id }, data: { totpEnabledAt: null, totpSecretEnc: null, totpLastStep: null } }),
    db.recoveryCode.deleteMany({ where: { userId: id } }),
  ]);
  await revokeSessions(id);
  await logEvent(id, "TOTP_OFF");
  await securityEmail(user.email, "Double authentification retirée par le support", ["À votre demande, notre équipe a retiré la double authentification de votre compte. Réactivez-la depuis vos paramètres."]);
  revalidatePath("/admin", "layout");
  return { ok: "Retirée." };
}

export async function adminHandleMessageAction(fd: FormData) {
  await requireAdmin();
  const m = await db.supportMessage.findUnique({ where: { id: String(fd.get("id")) } });
  if (m) await db.supportMessage.update({ where: { id: m.id }, data: { handledAt: m.handledAt ? null : new Date() } });
  revalidatePath("/admin", "layout");
}

export async function adminSupportAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const whatsapp = String(fd.get("whatsapp") ?? "").replace(/[^\d+ ]/g, "").trim();
  if (email && !z.string().email().safeParse(email).success) return { error: "Adresse email invalide." };
  if (whatsapp && !/^\+?\d{8,15}$/.test(whatsapp.replace(/ /g, ""))) return { error: "Numéro invalide. Écrivez-le avec l'indicatif du pays, par exemple +237 6 00 00 00 00." };
  await setSupport({ email, whatsapp });
  revalidatePath("/", "layout");
  return { ok: "Contact enregistré." };
}

export async function adminTestEmailAction(): Promise<FormState> {
  const me = await requireAdmin();
  const ok = await sendEmail({ to: me.email, subject: "Email de test IPviral", html: "<p>L'envoi d'emails fonctionne.</p>" });
  revalidatePath("/admin", "layout");
  return ok ? { ok: `Email envoyé à ${me.email}.` } : { error: "L'envoi a échoué. La réponse du service s'affiche ci-dessus." };
}
