"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createHash } from "node:crypto";
import { z } from "zod";
import { endSession, hashPassword, requireAdmin, requireUser, startSession, verifyPassword } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { db } from "@/lib/db";
import { completeManualRenewal, completeReplacement, deliverManualIp, fulfillOrder, replaceProxy, startCheckout } from "@/lib/orders";
import { setPrices } from "@/lib/settings";
import { encrypt } from "@/lib/crypto";
import { isBootstrapAdmin } from "@/lib/env";
import { syncBalances } from "@/lib/providers";
import { rateLimit } from "@/lib/ratelimit";

export type FormState = { error?: string; ok?: string } | undefined;

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}
const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/dashboard");

const credentials = z.object({
  email: z.string().trim().toLowerCase().email("Email invalide"),
  password: z.string().min(8, "8 caractères minimum").max(200),
});

export async function registerAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!rateLimit(`register:${await clientIp()}`, 5, 15 * 60_000)) return { error: "Trop de tentatives, réessayez dans 15 minutes." };
  const parsed = credentials.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (fd.get("cgu") !== "on") return { error: "Vous devez accepter les CGU." };
  const exists = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (exists) return { error: "Un compte existe déjà avec cet email." };
  const user = await db.user.create({
    data: { email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password), role: isBootstrapAdmin(parsed.data.email) ? "ADMIN" : "USER" },
  });
  await startSession(user.id);
  redirect(safeNext(fd.get("next")));
}

export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = credentials.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: "Email ou mot de passe incorrect." };
  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 10, 15 * 60_000) || !rateLimit(`login:${parsed.data.email}`, 5, 15 * 60_000))
    return { error: "Trop de tentatives, réessayez dans 15 minutes." };
  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user?.passwordHash || !(await verifyPassword(parsed.data.password, user.passwordHash))) return { error: "Email ou mot de passe incorrect." };
  if (user.role !== "ADMIN" && isBootstrapAdmin(user.email)) await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  await startSession(user.id);
  redirect(safeNext(fd.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

export async function checkoutAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/dashboard/buy");
  if (!rateLimit(`checkout:${user.id}`, 10, 10 * 60_000)) return { error: "Trop de commandes en peu de temps, patientez quelques minutes." };
  const countryCode = String(fd.get("country") ?? "");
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
  // Les erreurs techniques de la passerelle restent dans les logs, le client voit un message simple.
  if (!msg || msg.startsWith("Moneroo")) return "Le paiement n'a pas pu démarrer. Réessayez dans un instant ou contactez le support.";
  return msg;
}

export async function renewAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!rateLimit(`checkout:${user.id}`, 10, 10 * 60_000)) return { error: "Trop de demandes, patientez quelques minutes." };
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
  if (!rateLimit(`replace:${user.id}`, 3, 60 * 60_000)) return { error: "Trop de demandes de remplacement." };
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
  revalidatePath("/admin");
}

export async function adminSetProxyStatusAction(fd: FormData) {
  await requireAdmin();
  const status = String(fd.get("status"));
  if (status !== "ACTIVE" && status !== "SUSPENDED") return;
  await db.proxy.update({ where: { id: String(fd.get("proxyId")) }, data: { status } });
  revalidatePath("/admin");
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
  await db.proxy.create({ data: { ...p, userId: user.id, source: "MANUAL", isVip: true, externalOrderId: providerRef || "manual" } });
  revalidatePath("/admin");
  return { ok: `IP VIP ${p.ipAddress} attribuée à ${email}.` };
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
  revalidatePath("/admin");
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
  revalidatePath("/admin");
}

export async function adminSyncBalancesAction() {
  await requireAdmin();
  await syncBalances();
  revalidatePath("/admin");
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
  revalidatePath("/admin");
  return { ok: `IP ${creds.ipAddress} livrée.` };
}

export async function adminCompleteRenewalAction(fd: FormData) {
  await requireAdmin();
  await completeManualRenewal(String(fd.get("orderId")));
  revalidatePath("/admin");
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
  revalidatePath("/admin");
  return { ok: `Nouvelle IP ${creds.ipAddress} livrée au client.` };
}

/* ---------- Paramètres du compte ---------- */

export async function updateProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/dashboard/compte");
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  await db.user.update({ where: { id: user.id }, data: { name: name || null } });
  revalidatePath("/", "layout");
  return { ok: "Nom enregistré." };
}

export async function updateEmailAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/dashboard/compte");
  if (!rateLimit(`account:${user.id}`, 10, 10 * 60_000)) return { error: "Trop de tentatives, patientez quelques minutes." };
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Adresse email invalide." };
  const full = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (full.passwordHash && !(await verifyPassword(String(fd.get("password") ?? ""), full.passwordHash))) return { error: "Mot de passe incorrect." };
  if (email === full.email) return { ok: "C'est déjà votre adresse." };
  if (await db.user.findUnique({ where: { email } })) return { error: "Cette adresse est déjà utilisée par un autre compte." };
  await db.user.update({ where: { id: user.id }, data: { email } });
  revalidatePath("/", "layout");
  return { ok: "Adresse email modifiée." };
}

export async function updatePasswordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser("/dashboard/compte");
  if (!rateLimit(`account:${user.id}`, 10, 10 * 60_000)) return { error: "Trop de tentatives, patientez quelques minutes." };
  const next = String(fd.get("next") ?? "");
  if (next.length < 8) return { error: "Le nouveau mot de passe doit faire au moins 8 caractères." };
  if (next !== String(fd.get("confirm") ?? "")) return { error: "Les deux mots de passe ne sont pas identiques." };
  const full = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (full.passwordHash && !(await verifyPassword(String(fd.get("current") ?? ""), full.passwordHash))) return { error: "Mot de passe actuel incorrect." };
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  return { ok: "Mot de passe modifié." };
}
