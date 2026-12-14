import { appUrl } from "@/lib/env";
import "server-only";
import { Prisma } from "@prisma/client";
import { country, isCity, isCountry } from "./catalog";
import { db } from "./db";
import { alertAdmin, escapeHtml, sendEmail } from "./email";
import { gateway } from "./payments";
import { quote } from "./pricing";
import { buyWithFailover, extendOnAccount, replaceOnAccount } from "./providers";
import { getSurcharges } from "./settings";

const MAX_FULFILL_TRIES = 3;
export const REPLACE_WINDOW_MS = 24 * 3600 * 1000;

/** Crée la commande PENDING puis initialise le paiement. Le prix est TOUJOURS recalculé côté serveur. */
export async function startCheckout(p: {
  user: { id: string; email: string };
  type: "NEW" | "RENEW";
  countryCode: string;
  quantity: number;
  durationMonths: number;
  city?: string | null;
  cleanIp?: boolean;
  targetProxyId?: string;
}) {
  if (p.type === "RENEW") {
    const proxy = await db.proxy.findFirst({ where: { id: p.targetProxyId, userId: p.user.id } });
    if (!proxy) throw new Error("Proxy introuvable");
    if (proxy.status === "SUSPENDED") throw new Error("Cette IP est suspendue");
    // Une prolongation garde les options de l'IP (ville choisie, IP vierge) et donc leur supplément.
    p.quantity = 1;
    p.countryCode = proxy.countryCode;
    p.city = proxy.city;
    p.cleanIp = proxy.isVip;
  }
  if (!isCountry(p.countryCode)) throw new Error("Pays invalide");
  const city = p.city || null;
  if (!isCity(p.countryCode, city)) throw new Error("Ville invalide pour ce pays");
  const q = quote(p.quantity, p.durationMonths, { city: !!city, clean: !!p.cleanIp }, await getSurcharges());
  const gw = gateway();
  const order = await db.order.create({
    data: {
      userId: p.user.id,
      type: p.type,
      countryCode: p.countryCode,
      city,
      cleanIp: !!p.cleanIp,
      quantity: q.quantity,
      durationMonths: q.durationMonths,
      amountFcfa: q.total,
      currency: process.env.PAYMENT_CURRENCY ?? "XOF",
      paymentProvider: gw.name,
      targetProxyId: p.type === "RENEW" ? p.targetProxyId : null,
    },
  });
  const c = country(p.countryCode)!;
  const { providerTxId, checkoutUrl } = await gw.initialize({
    orderId: order.id,
    amount: order.amountFcfa,
    currency: order.currency,
    description: `${p.type === "NEW" ? `${q.quantity} proxy ISP` : "Prolongation IP"} ${city ? `${city}, ` : ""}${c.name}${p.cleanIp ? " (IP vierge)" : ""} - ${q.durationMonths} mois`,
    customerEmail: p.user.email,
    returnUrl: `${appUrl()}/checkout/return?order=${order.id}`,
    metadata: { userId: p.user.id, country: p.countryCode, city: city ?? "", cleanIp: String(!!p.cleanIp), quantity: String(q.quantity), durationMonths: String(q.durationMonths), type: p.type },
  });
  await db.order.update({ where: { id: order.id }, data: { providerTxId } });
  return checkoutUrl;
}

/**
 * Point d'entrée unique (webhook ET page de retour) : on ne croit jamais le corps du
 * webhook, on re-vérifie auprès de la passerelle, on contrôle le montant, puis on
 * « réclame » la commande atomiquement (PENDING → PAID) : un seul appel livre.
 */
export async function confirmPayment(providerTxId: string) {
  const order = await db.order.findUnique({ where: { providerTxId } });
  if (!order) throw new Error(`Commande inconnue pour tx ${providerTxId}`);
  if (order.status !== "PENDING") return order.status === "PAID" ? fulfillOrder(order.id) : undefined;

  const v = await gateway().verify(providerTxId);
  if (v.status === "pending") return;
  if (v.status === "failed") {
    await db.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "FAILED" } });
    return;
  }
  if (v.amount < order.amountFcfa || v.currency !== order.currency || (v.orderId && v.orderId !== order.id)) {
    await alertAdmin("Montant/devise incohérent", JSON.stringify({ order, v }, null, 2));
    throw new Error("Paiement incohérent avec la commande");
  }
  const claimed = await db.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "PAID", paidAt: new Date() } });
  if (claimed.count === 1) await fulfillOrder(order.id);
}

/** Livraison idempotente et reprenable (relancée par le CRON ou l'admin en cas d'échec). */
export async function fulfillOrder(orderId: string) {
  if (await routeToManual(orderId)) return;
  const claimed = await db.order.updateMany({
    where: { id: orderId, status: "PAID", fulfillment: { in: ["NOT_STARTED", "FAILED"] } },
    data: { fulfillment: "IN_PROGRESS", fulfillmentTries: { increment: 1 }, fulfillmentError: null },
  });
  if (claimed.count === 0) return;
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, proxies: true } });
  let cost = Number(order.costUsd ?? 0);

  try {
    if (order.type === "NEW") {
      // Reprise partielle : on n'achète que les IP manquantes.
      for (let i = order.proxies.length; i < order.quantity; i++) {
        const { proxy, costUsd, accountId } = await buyWithFailover({ countryCode: order.countryCode, city: order.city, months: order.durationMonths, idempotencyKey: `${order.id}-${i}` });
        cost += costUsd;
        await db.$transaction([
          db.proxy.create({ data: { ...proxy, providerAccountId: accountId, userId: order.userId, orderId: order.id, countryCode: order.countryCode, city: order.city } }),
          db.order.update({ where: { id: order.id }, data: { costUsd: new Prisma.Decimal(cost.toFixed(2)) } }),
        ]);
      }
    } else {
      const target = await db.proxy.findUniqueOrThrow({ where: { id: order.targetProxyId! } });
      if (!target.providerAccountId) throw new Error("IP sans compte fournisseur (manuelle) : prolongation à faire à la main");
      const { expiresAt, costUsd } = await extendOnAccount(target.providerAccountId, target.externalOrderId, order.durationMonths);
      cost += costUsd;
      await db.$transaction([
        db.proxy.update({ where: { id: target.id }, data: { expiresAt, status: "ACTIVE", reminderSentAt: null } }),
        db.order.update({ where: { id: order.id }, data: { costUsd: new Prisma.Decimal(cost.toFixed(2)) } }),
      ]);
    }
    await db.order.update({ where: { id: order.id }, data: { fulfillment: "DONE" } });
    await sendDeliveryEmail(order.id);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    await db.order.update({ where: { id: order.id }, data: { fulfillment: "FAILED", fulfillmentError: msg.slice(0, 1000) } });
    await alertAdmin(`Livraison échouée (${order.id})`, `Client: ${order.user.email}\nEssai ${order.fulfillmentTries + 1}/${MAX_FULFILL_TRIES}\n${msg}`);
  }
}

/**
 * IP vierge (0 % Fraud Score) et prolongation d'une IP manuelle : pas d'API, l'admin livre
 * depuis le back-office (fournisseur secondaire). Retourne true si la commande part en manuel.
 */
async function routeToManual(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, targetProxy: true } });
  const manual = order.type === "NEW" ? order.cleanIp : order.targetProxy?.source === "MANUAL";
  if (!manual) return false;
  const moved = await db.order.updateMany({ where: { id: orderId, status: "PAID", fulfillment: "NOT_STARTED" }, data: { fulfillment: "MANUAL_PENDING" } });
  if (moved.count === 1) {
    const what = order.type === "NEW" ? `${order.quantity} IP vierge(s) ${order.city ?? ""} ${order.countryCode}, ${order.durationMonths} mois` : `prolongation de ${order.targetProxy!.ipAddress} (${order.durationMonths} mois)`;
    await alertAdmin(`À livrer manuellement : ${what}`, `Client : ${order.user.email}\nCommande : ${order.id}\nÀ traiter dans /admin, section « Livraisons manuelles ».`);
    await sendEmail({
      to: order.user.email,
      subject: "Paiement reçu — préparation de votre commande",
      html: `<p>Merci ! Votre commande (${escapeHtml(what)}) est préparée par notre équipe et vous sera livrée sous 24h maximum, par email et dans <a href="${appUrl()}/dashboard">votre espace</a>.</p>`,
    });
  }
  return true;
}

export type ManualCreds = { ipAddress: string; httpPort: number; socksPort: number; username: string; password: string; ref?: string };

/** Admin : livre UNE IP d'une commande manuelle. La commande passe à DONE quand toutes ses IP sont livrées. */
export async function deliverManualIp(orderId: string, c: ManualCreds) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { proxies: true } });
  if (order.type !== "NEW" || order.fulfillment !== "MANUAL_PENDING") throw new Error("Commande non concernée");
  if (order.proxies.length >= order.quantity) throw new Error("Toutes les IP sont déjà livrées");
  const expiresAt = new Date();
  expiresAt.setMonth(expiresAt.getMonth() + order.durationMonths);
  const { ref, ...creds } = c;
  await db.proxy.create({
    data: { ...creds, userId: order.userId, orderId: order.id, countryCode: order.countryCode, city: order.city, source: "MANUAL", isVip: order.cleanIp, externalOrderId: ref || "manual", expiresAt },
  });
  if (order.proxies.length + 1 >= order.quantity) {
    await db.order.update({ where: { id: order.id }, data: { fulfillment: "DONE" } });
    await sendDeliveryEmail(order.id);
  }
}

/** Admin : confirme qu'une prolongation manuelle a été faite chez le fournisseur secondaire. */
export async function completeManualRenewal(orderId: string) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { targetProxy: true } });
  if (order.type !== "RENEW" || order.fulfillment !== "MANUAL_PENDING" || !order.targetProxy) throw new Error("Commande non concernée");
  const base = order.targetProxy.expiresAt > new Date() ? order.targetProxy.expiresAt : new Date();
  const expiresAt = new Date(base);
  expiresAt.setMonth(expiresAt.getMonth() + order.durationMonths);
  await db.$transaction([
    db.proxy.update({ where: { id: order.targetProxy.id }, data: { expiresAt, status: "ACTIVE", reminderSentAt: null } }),
    db.order.update({ where: { id: order.id }, data: { fulfillment: "DONE" } }),
  ]);
  await sendDeliveryEmail(order.id);
}

export async function retryFailedFulfillments() {
  const failed = await db.order.findMany({
    where: { status: "PAID", fulfillment: { in: ["FAILED", "NOT_STARTED"] }, fulfillmentTries: { lt: MAX_FULFILL_TRIES } },
    select: { id: true },
  });
  for (const o of failed) await fulfillOrder(o.id);
  return failed.length;
}

async function sendDeliveryEmail(orderId: string) {
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, proxies: true, targetProxy: true } });
  const c = country(o.countryCode)!;
  const url = `${appUrl()}/dashboard`;
  if (o.type === "NEW") {
    const rows = o.proxies.map((p) => `<li>${p.city ? `${escapeHtml(p.city)} — ` : ""}${p.isVip ? "IP vierge — " : ""}<code>${p.ipAddress}:${p.httpPort}:${escapeHtml(p.username)}:${escapeHtml(p.password)}</code> (HTTP) — SOCKS5 port ${p.socksPort}</li>`).join("");
    await sendEmail({ to: o.user.email, subject: `Vos ${o.quantity} proxy(s) ${c.name} sont prêts`, html: `<p>Merci pour votre achat !</p><ul>${rows}</ul><p>Remplacement gratuit sous 24h si une IP est bloquée : <a href="${url}">votre espace</a>.</p>` });
  } else {
    await sendEmail({ to: o.user.email, subject: `IP ${o.targetProxy!.ipAddress} prolongée`, html: `<p>Votre IP ${o.targetProxy!.ipAddress} est prolongée jusqu'au ${o.targetProxy!.expiresAt.toLocaleDateString("fr-FR")}.</p><p><a href="${url}">Voir mes proxies</a></p>` });
  }
}

export function canReplace(p: { purchasedAt: Date; replacedCount: number; status: string; source: string }, now = new Date()) {
  return p.source === "PROVIDER" && p.status === "ACTIVE" && p.replacedCount < 1 && now.getTime() - p.purchasedAt.getTime() < REPLACE_WINDOW_MS;
}

export async function replaceProxy(userId: string, proxyId: string, reason?: string) {
  // Réclamation atomique : incrémente replacedCount uniquement s'il vaut 0 et dans la fenêtre de 24h.
  const claimed = await db.proxy.updateMany({
    where: { id: proxyId, userId, replacedCount: 0, status: "ACTIVE", source: "PROVIDER", purchasedAt: { gt: new Date(Date.now() - REPLACE_WINDOW_MS) } },
    data: { replacedCount: { increment: 1 } },
  });
  if (claimed.count === 0) throw new Error("Remplacement non disponible pour cette IP");
  const proxy = await db.proxy.findUniqueOrThrow({ where: { id: proxyId } });
  const req = await db.replacementRequest.create({ data: { proxyId, userId, oldIp: proxy.ipAddress, reason: reason?.slice(0, 500) } });
  try {
    if (!proxy.providerAccountId) throw new Error("IP manuelle : remplacement via le support");
    const n = await replaceOnAccount(proxy.providerAccountId, proxy.externalOrderId);
    await db.$transaction([
      db.proxy.update({ where: { id: proxyId }, data: { ipAddress: n.ipAddress, httpPort: n.httpPort, socksPort: n.socksPort, username: n.username, password: n.password, externalOrderId: n.externalOrderId } }),
      db.replacementRequest.update({ where: { id: req.id }, data: { status: "DONE", newIp: n.ipAddress } }),
    ]);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    // On rend le droit au remplacement au client : l'échec n'est pas de son fait.
    await db.$transaction([
      db.proxy.update({ where: { id: proxyId }, data: { replacedCount: { decrement: 1 } } }),
      db.replacementRequest.update({ where: { id: req.id }, data: { status: "FAILED", error: msg.slice(0, 1000) } }),
    ]);
    await alertAdmin("Remplacement échoué", `${proxy.ipAddress} (${proxyId})\n${msg}`);
    throw new Error("Le remplacement a échoué, le support a été prévenu. Réessayez plus tard.");
  }
}
