import { appUrl } from "@/lib/env";
import "server-only";
import { Prisma } from "@prisma/client";
import { findCity, findCountry, findPlan } from "./catalog";
import { getCatalog } from "./catalog-server";
import { countryName } from "./countries";
import { encrypt, unseal } from "./crypto";
import { db } from "./db";
import { alertAdmin, escapeHtml, sendEmail } from "./email";
import { gateway } from "./payments";
import { durationLabel, quote } from "./pricing";
import { buyWithFailover, extendOnAccount, pollOnAccount, replaceOnAccount } from "./providers";
import { ProviderError, type ProvisionedProxy } from "./providers/types";
import { getPrices } from "./settings";

const MAX_FULFILL_TRIES = 3;
export const REPLACE_WINDOW_MS = 24 * 3600 * 1000;

/** Crée la commande PENDING puis initialise le paiement. Le prix est TOUJOURS recalculé côté serveur. */
export async function startCheckout(p: {
  user: { id: string; email: string };
  type: "NEW" | "RENEW";
  countryCode: string;
  quantity: number;
  durationDays: number;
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
  // Le catalogue est celui d'IPRoyal à l'instant T : pays, ville et durée doivent y exister et être en stock.
  const cat = await getCatalog();
  if (!findPlan(cat, p.durationDays)) throw new Error("Durée indisponible");
  const c = findCountry(cat, p.countryCode);
  const city = p.city || null;
  const cityRow = findCity(c, city);
  let locationId: number | null = null;
  if (p.type === "NEW") {
    if (!c) throw new Error("Pays indisponible");
    if (!p.cleanIp && !c.inStock) throw new Error(`${c.name} est en rupture de stock chez notre fournisseur. Choisissez un autre pays.`);
    if (city && (!cityRow || (!p.cleanIp && !cityRow.inStock))) throw new Error(`${city} n'est plus disponible. Choisissez une autre ville ou « au hasard ».`);
    locationId = cityRow?.locationId ?? c.locationId;
  }
  const q = quote(p.quantity, p.durationDays, { city: !!city, clean: !!p.cleanIp }, await getPrices());
  const gw = gateway();
  const order = await db.order.create({
    data: {
      userId: p.user.id,
      type: p.type,
      countryCode: p.countryCode,
      city,
      cleanIp: !!p.cleanIp,
      quantity: q.quantity,
      durationDays: q.days,
      providerLocationId: locationId,
      amountFcfa: q.total,
      currency: process.env.PAYMENT_CURRENCY ?? "XOF",
      paymentProvider: gw.name,
      targetProxyId: p.type === "RENEW" ? p.targetProxyId : null,
    },
  });
  const { providerTxId, checkoutUrl } = await gw.initialize({
    orderId: order.id,
    amount: chargeAmount(order.amountFcfa, order.currency),
    currency: order.currency,
    description: `${p.type === "NEW" ? `${q.quantity} proxy ISP` : "Prolongation IP"} ${city ? `${city}, ` : ""}${countryName(p.countryCode)}${p.cleanIp ? " (IP vierge)" : ""} - ${durationLabel(q.days)}`,
    customerEmail: p.user.email,
    returnUrl: `${appUrl()}/checkout/return?order=${order.id}`,
    metadata: { userId: p.user.id, country: p.countryCode, city: city ?? "", cleanIp: String(!!p.cleanIp), quantity: String(q.quantity), durationDays: String(q.days), type: p.type },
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
  if (v.amount < chargeAmount(order.amountFcfa, order.currency) || v.currency !== order.currency || (v.orderId && v.orderId !== order.id)) {
    await alertAdmin("Montant/devise incohérent", JSON.stringify({ order, v }, null, 2));
    throw new Error("Paiement incohérent avec la commande");
  }
  const claimed = await db.order.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "PAID", paidAt: new Date() } });
  if (claimed.count === 1) await fulfillOrder(order.id);
}

/** Livraison idempotente et reprenable (relancée par le CRON, la page de retour ou l'admin). */
export async function fulfillOrder(orderId: string) {
  if (await routeToManual(orderId)) return;
  // Une commande déjà passée chez le fournisseur se relit sans compter un nouvel essai.
  const resumed = await db.order.updateMany({ where: { id: orderId, status: "PAID", fulfillment: "PROVIDER_PENDING" }, data: { fulfillment: "IN_PROGRESS" } });
  const claimed = resumed.count
    ? resumed
    : await db.order.updateMany({
        where: { id: orderId, status: "PAID", fulfillment: { in: ["NOT_STARTED", "FAILED"] } },
        data: { fulfillment: "IN_PROGRESS", fulfillmentTries: { increment: 1 }, fulfillmentError: null },
      });
  if (claimed.count === 0) return;
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, proxies: true } });
  let cost = Number(order.costUsd ?? 0);
  const plan = findPlan(await getCatalog(), order.durationDays);

  try {
    if (order.type === "NEW") {
      const missing = order.quantity - order.proxies.length;
      if (missing > 0) {
        let accountId = order.providerAccountId;
        let r;
        if (order.providerOrderRef && accountId) {
          r = await pollOnAccount(accountId, order.providerOrderRef, missing);
        } else {
          const bought = await buyWithFailover({
            countryCode: order.countryCode, city: order.city, locationId: order.providerLocationId, planId: plan?.id,
            days: order.durationDays, quantity: missing, idempotencyKey: `${order.id}-${order.proxies.length}`,
          });
          accountId = bought.accountId;
          cost += bought.costUsd;
          r = bought;
          await db.order.update({ where: { id: order.id }, data: { providerOrderRef: bought.externalOrderId, providerAccountId: accountId, costUsd: new Prisma.Decimal(cost.toFixed(2)) } });
        }
        if (r.status === "pending") {
          await db.order.update({ where: { id: order.id }, data: { fulfillment: "PROVIDER_PENDING" } });
          return;
        }
        await saveProxies(order, r.proxies, accountId!);
        const delivered = await db.proxy.count({ where: { orderId: order.id } });
        if (delivered < order.quantity)
          throw new ProviderError("UNCERTAIN", `Livraison incomplète : ${delivered}/${order.quantity} IP reçues (commande fournisseur ${r.externalOrderId}). Vérifier chez le fournisseur.`);
        // Commande suivante (complément) : repartir d'un achat neuf.
        await db.order.update({ where: { id: order.id }, data: { providerOrderRef: null, providerAccountId: null } });
      }
    } else {
      const target = await db.proxy.findUniqueOrThrow({ where: { id: order.targetProxyId! } });
      if (!target.providerAccountId) throw new Error("IP sans compte fournisseur (manuelle) : prolongation à faire à la main");
      const r = await extendOnAccount(target.providerAccountId, { externalOrderId: target.externalOrderId, ipAddress: target.ipAddress, days: order.durationDays, planId: plan?.id });
      cost += r.costUsd;
      await db.$transaction([
        db.proxy.update({ where: { id: target.id }, data: { expiresAt: r.expiresAt, externalOrderId: r.externalOrderId, status: "ACTIVE", reminderSentAt: null } }),
        db.order.update({ where: { id: order.id }, data: { costUsd: new Prisma.Decimal(cost.toFixed(2)) } }),
      ]);
    }
    await db.order.update({ where: { id: order.id }, data: { fulfillment: "DONE" } });
    await sendDeliveryEmail(order.id);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const uncertain = e instanceof ProviderError && e.kind === "UNCERTAIN";
    await db.order.update({
      where: { id: order.id },
      // Achat peut-être passé : pas de relance automatique, l'admin vérifie chez IPRoyal d'abord.
      data: { fulfillment: "FAILED", fulfillmentError: msg.slice(0, 1000), ...(uncertain ? { fulfillmentTries: MAX_FULFILL_TRIES } : {}) },
    });
    await alertAdmin(`Livraison échouée (${order.id})`, `Client: ${order.user.email}\nEssai ${order.fulfillmentTries + 1}/${MAX_FULFILL_TRIES}\n${msg}`);
  }
}

async function saveProxies(order: { id: string; userId: string; countryCode: string; city: string | null; proxies: { ipAddress: string }[] }, list: ProvisionedProxy[], accountId: string) {
  const known = new Set(order.proxies.map((p) => p.ipAddress));
  const fresh = list.filter((p) => !known.has(p.ipAddress));
  await db.proxy.createMany({
    data: fresh.map((p) => ({ ...p, password: encrypt(p.password), providerAccountId: accountId, userId: order.userId, orderId: order.id, countryCode: order.countryCode, city: order.city })),
  });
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
    const what = order.type === "NEW" ? `${order.quantity} IP vierge(s) ${order.city ?? ""} ${countryName(order.countryCode)}, ${durationLabel(order.durationDays)}` : `prolongation de ${order.targetProxy!.ipAddress} (${durationLabel(order.durationDays)})`;
    await alertAdmin(`À livrer manuellement : ${what}`, `Client : ${order.user.email}\nCommande : ${order.id}\nÀ traiter dans /admin.`);
    await sendEmail({
      to: order.user.email,
      subject: "Paiement reçu, préparation de votre commande",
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
  const expiresAt = new Date(Date.now() + order.durationDays * 86400000);
  const { ref, ...creds } = c;
  await db.proxy.create({
    data: { ...creds, password: encrypt(creds.password), userId: order.userId, orderId: order.id, countryCode: order.countryCode, city: order.city, source: "MANUAL", isVip: order.cleanIp, externalOrderId: ref || "manual", expiresAt },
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
  const expiresAt = new Date(base.getTime() + order.durationDays * 86400000);
  await db.$transaction([
    db.proxy.update({ where: { id: order.targetProxy.id }, data: { expiresAt, status: "ACTIVE", reminderSentAt: null } }),
    db.order.update({ where: { id: order.id }, data: { fulfillment: "DONE" } }),
  ]);
  await sendDeliveryEmail(order.id);
}

export async function retryFailedFulfillments() {
  const failed = await db.order.findMany({
    where: { status: "PAID", OR: [{ fulfillment: "PROVIDER_PENDING" }, { fulfillment: { in: ["FAILED", "NOT_STARTED"] }, fulfillmentTries: { lt: MAX_FULFILL_TRIES } }] },
    select: { id: true },
  });
  for (const o of failed) await fulfillOrder(o.id);
  return failed.length;
}

async function sendDeliveryEmail(orderId: string) {
  const o = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { user: true, proxies: true, targetProxy: true } });
  const cname = countryName(o.countryCode);
  const url = `${appUrl()}/dashboard`;
  if (o.type === "NEW") {
    const rows = o.proxies.map((p) => `<li>${p.city ? `${escapeHtml(p.city)} : ` : ""}${p.isVip ? "IP vierge : " : ""}<code>${p.ipAddress}:${p.httpPort}:${escapeHtml(p.username)}:${escapeHtml(unseal(p.password))}</code> (HTTP), SOCKS5 port ${p.socksPort}</li>`).join("");
    await sendEmail({ to: o.user.email, subject: `Vos ${o.quantity} proxy(s) ${cname} sont prêts`, html: `<p>Merci pour votre achat !</p><ul>${rows}</ul><p>Remplacement gratuit sous 24h si une IP est bloquée : <a href="${url}">votre espace</a>.</p>` });
  } else {
    await sendEmail({ to: o.user.email, subject: `IP ${o.targetProxy!.ipAddress} prolongée`, html: `<p>Votre IP ${o.targetProxy!.ipAddress} est prolongée jusqu'au ${o.targetProxy!.expiresAt.toLocaleDateString("fr-FR")}.</p><p><a href="${url}">Voir mes proxies</a></p>` });
  }
}

export function canReplace(p: { purchasedAt: Date; replacedCount: number; status: string; source: string }, now = new Date()) {
  return p.source === "PROVIDER" && p.status === "ACTIVE" && p.replacedCount < 1 && now.getTime() - p.purchasedAt.getTime() < REPLACE_WINDOW_MS;
}

/**
 * Remplacement garanti 24 h. Si le fournisseur ne remplace pas par API (IPRoyal), la demande
 * reste en attente : l'admin obtient une nouvelle IP via le support et la saisit dans le back-office.
 */
export async function replaceProxy(userId: string, proxyId: string, reason?: string): Promise<"done" | "pending"> {
  // Réclamation atomique : incrémente replacedCount uniquement s'il vaut 0 et dans la fenêtre de 24h.
  const claimed = await db.proxy.updateMany({
    where: { id: proxyId, userId, replacedCount: 0, status: "ACTIVE", source: "PROVIDER", purchasedAt: { gt: new Date(Date.now() - REPLACE_WINDOW_MS) } },
    data: { replacedCount: { increment: 1 } },
  });
  if (claimed.count === 0) throw new Error("Remplacement non disponible pour cette IP");
  const proxy = await db.proxy.findUniqueOrThrow({ where: { id: proxyId }, include: { user: true } });
  const req = await db.replacementRequest.create({ data: { proxyId, userId, oldIp: proxy.ipAddress, reason: reason?.slice(0, 500) } });
  try {
    if (!proxy.providerAccountId) throw new Error("IP manuelle : remplacement via le support");
    const n = await replaceOnAccount(proxy.providerAccountId, proxy.externalOrderId);
    await db.$transaction([
      db.proxy.update({ where: { id: proxyId }, data: { ipAddress: n.ipAddress, httpPort: n.httpPort, socksPort: n.socksPort, username: n.username, password: encrypt(n.password), externalOrderId: n.externalOrderId } }),
      db.replacementRequest.update({ where: { id: req.id }, data: { status: "DONE", newIp: n.ipAddress } }),
    ]);
    return "done";
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (e instanceof ProviderError && e.kind === "UNSUPPORTED") {
      await alertAdmin("Remplacement d'IP à faire", `Client : ${proxy.user.email}\nIP : ${proxy.ipAddress} (commande fournisseur ${proxy.externalOrderId})\nMotif : ${reason ?? "-"}\nObtenez une nouvelle IP auprès du support du fournisseur puis saisissez-la dans /admin.`);
      return "pending";
    }
    // On rend le droit au remplacement au client : l'échec n'est pas de son fait.
    await db.$transaction([
      db.proxy.update({ where: { id: proxyId }, data: { replacedCount: { decrement: 1 } } }),
      db.replacementRequest.update({ where: { id: req.id }, data: { status: "FAILED", error: msg.slice(0, 1000) } }),
    ]);
    await alertAdmin("Remplacement échoué", `${proxy.ipAddress} (${proxyId})\n${msg}`);
    throw new Error("Le remplacement a échoué, le support a été prévenu. Réessayez plus tard.");
  }
}

/** Admin : saisit la nouvelle IP d'une demande de remplacement en attente. */
export async function completeReplacement(requestId: string, c: ManualCreds) {
  const req = await db.replacementRequest.findUniqueOrThrow({ where: { id: requestId }, include: { proxy: true, user: true } });
  if (req.status !== "PENDING") throw new Error("Demande déjà traitée");
  const { ref, ...creds } = c;
  await db.$transaction([
    db.proxy.update({ where: { id: req.proxyId }, data: { ...creds, password: encrypt(creds.password), ...(ref ? { externalOrderId: ref } : {}) } }),
    db.replacementRequest.update({ where: { id: req.id }, data: { status: "DONE", newIp: creds.ipAddress } }),
  ]);
  await sendEmail({
    to: req.user.email,
    subject: "Votre IP a été remplacée",
    html: `<p>Votre IP ${escapeHtml(req.oldIp)} est remplacée par <b>${escapeHtml(creds.ipAddress)}</b>.</p><p><code>${escapeHtml(creds.ipAddress)}:${creds.httpPort}:${escapeHtml(creds.username)}:${escapeHtml(creds.password)}</code> (HTTP), SOCKS5 port ${creds.socksPort}</p><p><a href="${appUrl()}/dashboard/proxies">Voir mes proxies</a></p>`,
  });
}

/**
 * Montant à encaisser dans la devise de la passerelle. Les prix sont en FCFA ; en XOF/XAF on encaisse tel quel.
 * En USD ou EUR (par exemple le guichet de test Moneroo, qui ne fonctionne qu'en USD), on convertit, arrondi au supérieur.
 */
export function chargeAmount(fcfa: number, currency: string): number {
  if (currency === "XOF" || currency === "XAF") return fcfa;
  const rate = currency === "EUR" ? 655.957 : Number(process.env.USD_TO_FCFA ?? 620);
  return Math.max(1, Math.ceil(fcfa / rate));
}
