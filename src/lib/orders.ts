import { appUrl } from "@/lib/env";
import "server-only";
import { Prisma } from "@prisma/client";
import { country, isCountry } from "./catalog";
import { db } from "./db";
import { alertAdmin, escapeHtml, sendEmail } from "./email";
import { gateway } from "./payments";
import { quote } from "./pricing";
import { buyWithFailover, extendOnAccount, replaceOnAccount } from "./providers";

const MAX_FULFILL_TRIES = 3;
export const REPLACE_WINDOW_MS = 24 * 3600 * 1000;

/** Crée la commande PENDING puis initialise le paiement. Le prix est TOUJOURS recalculé côté serveur. */
export async function startCheckout(p: {
  user: { id: string; email: string };
  type: "NEW" | "RENEW";
  countryCode: string;
  quantity: number;
  durationMonths: number;
  targetProxyId?: string;
}) {
  if (p.type === "RENEW") {
    const proxy = await db.proxy.findFirst({ where: { id: p.targetProxyId, userId: p.user.id } });
    if (!proxy) throw new Error("Proxy introuvable");
    if (proxy.source !== "PROVIDER") throw new Error("Contactez le support pour prolonger cette IP");
    if (proxy.status === "SUSPENDED") throw new Error("Cette IP est suspendue");
    p.quantity = 1;
    p.countryCode = proxy.countryCode;
  }
  if (!isCountry(p.countryCode)) throw new Error("Pays invalide");
  const q = quote(p.quantity, p.durationMonths);
  const gw = gateway();
  const order = await db.order.create({
    data: {
      userId: p.user.id,
      type: p.type,
      countryCode: p.countryCode,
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
    description: p.type === "NEW" ? `${q.quantity} proxy ISP ${c.name} - ${q.durationMonths} mois` : `Prolongation IP ${c.name} - ${q.durationMonths} mois`,
    customerEmail: p.user.email,
    returnUrl: `${appUrl()}/checkout/return?order=${order.id}`,
    metadata: { userId: p.user.id, country: p.countryCode, quantity: String(q.quantity), durationMonths: String(q.durationMonths), type: p.type },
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
        const { proxy, costUsd, accountId } = await buyWithFailover({ countryCode: order.countryCode, months: order.durationMonths, idempotencyKey: `${order.id}-${i}` });
        cost += costUsd;
        await db.$transaction([
          db.proxy.create({ data: { ...proxy, providerAccountId: accountId, userId: order.userId, orderId: order.id, countryCode: order.countryCode } }),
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
    const rows = o.proxies.map((p) => `<li><code>${p.ipAddress}:${p.httpPort}:${escapeHtml(p.username)}:${escapeHtml(p.password)}</code> (HTTP) — SOCKS5 port ${p.socksPort}</li>`).join("");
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
