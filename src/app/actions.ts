"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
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
    return { error: e instanceof Error ? e.message : "Erreur lors de l'initialisation du paiement" };
  }
  redirect(url);
}

export async function renewAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!rateLimit(`checkout:${user.id}`, 10, 10 * 60_000)) return { error: "Trop de demandes, patientez quelques minutes." };
  let url: string;
  try {
    url = await startCheckout({ user, type: "RENEW", countryCode: "", quantity: 1, durationDays: Number(fd.get("days")), targetProxyId: String(fd.get("proxyId")) });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erreur" };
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

const accountSchema = z.object({
  label: z.string().trim().min(2).max(50),
  provider: z.enum(["IPROYAL", "PROXYWING"]),
  apiKey: z.string().trim().min(4),
  costPerIpMonthUsd: z.coerce.number().positive(),
  balanceUsd: z.coerce.number().min(0),
  lowBalanceUsd: z.coerce.number().min(0),
  priority: z.coerce.number().int().min(0).max(1000),
});

export async function adminAddAccountAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = accountSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const { apiKey, ...a } = parsed.data;
  if (await db.providerAccount.findUnique({ where: { label: a.label } })) return { error: "Ce libellé existe déjà." };
  await db.providerAccount.create({ data: { ...a, apiKeyEnc: encrypt(apiKey) } });
  // On récupère tout de suite le vrai solde (valide aussi la clé API).
  const res = (await syncBalances()).find((r) => r.label === a.label);
  revalidatePath("/admin");
  return res?.error ? { error: `Compte ajouté mais la lecture du solde a échoué : ${res.error}` } : { ok: `Compte ${a.label} ajouté (solde ${res?.balance} $).` };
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
  const city = Number(fd.get("city")), clean = Number(fd.get("clean"));
  const plans: Record<number, number> = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("plan_")) plans[Number(k.slice(5))] = Number(v);
  const all = [city, clean, ...Object.values(plans)];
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
