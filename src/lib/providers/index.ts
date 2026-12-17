import "server-only";
import { Prisma, type ProviderAccount } from "@prisma/client";
import { decrypt } from "../crypto";
import { mocksAllowed } from "../env";
import { db } from "../db";
import { alertAdmin } from "../email";
import { iproyalClient } from "./iproyal";
import { mockClient } from "./mock";
import { proxywingClient } from "./proxywing";
import { ProviderError, type BuyRequest, type ProviderClient, type ProvisionedProxy } from "./types";

const D = (n: number) => new Prisma.Decimal(n.toFixed(2));

/** Paiements simulés : un faux paiement ne doit JAMAIS dépenser les crédits d'un vrai compte. */
const fakePayments = () => (process.env.PAYMENT_PROVIDER ?? "mock") === "mock";

export function clientFor(acc: ProviderAccount, purpose: "read" | "spend" = "read"): ProviderClient {
  const key = decrypt(acc.apiKeyEnc);
  if (purpose === "spend" && fakePayments() && !key.startsWith("mock:"))
    throw new ProviderError("OTHER", `${acc.label} : compte réel non utilisé tant que les paiements sont simulés (mode démo)`);
  if (key.startsWith("mock:")) {
    if (!mocksAllowed()) throw new Error(`Compte ${acc.label} : clé mock interdite en production`);
    return mockClient(key, acc.label);
  }
  return acc.provider === "IPROYAL" ? iproyalClient(key, acc.label) : proxywingClient(key, acc.label);
}

/** Réserve `amount` $ sur le compte, atomiquement. Empêche deux commandes simultanées de vider le même compte. */
async function reserve(accountId: string, amount: number, requireActive: boolean) {
  const r = await db.providerAccount.updateMany({
    where: { id: accountId, balanceUsd: { gte: D(amount) }, ...(requireActive ? { isActive: true } : {}) },
    data: { balanceUsd: { decrement: D(amount) } },
  });
  return r.count === 1;
}
const refund = (accountId: string, amount: number) =>
  db.providerAccount.update({ where: { id: accountId }, data: { balanceUsd: { increment: D(amount) } } });

/** Après un débit : régularise l'estimation avec le coût réel et coupe le compte s'il ne peut plus servir une IP. */
async function settle(acc: ProviderAccount, reserved: number, actual: number) {
  const realCost = actual > 0 ? actual : reserved;
  const updated = await db.providerAccount.update({ where: { id: acc.id }, data: { balanceUsd: { increment: D(reserved - realCost) } } });
  if (updated.isActive && updated.balanceUsd.lt(updated.costPerIpMonthUsd)) await autoDisable(updated, "Solde épuisé");
  else if (updated.balanceUsd.lt(updated.lowBalanceUsd)) await alertAdmin(`Solde bas : ${acc.label}`, `Solde estimé ${updated.balanceUsd} $ (seuil ${updated.lowBalanceUsd} $).`);
  return realCost;
}

async function autoDisable(acc: ProviderAccount, reason: string) {
  const r = await db.providerAccount.updateMany({ where: { id: acc.id, isActive: true }, data: { isActive: false, autoDisabled: true, disabledReason: reason } });
  if (r.count) await alertAdmin(`Compte fournisseur désactivé : ${acc.label}`, `${reason}. Les nouvelles commandes basculent sur le compte suivant.\nLes renouvellements des IP de ce compte échoueront tant qu'il n'est pas rechargé.`);
}

/** Coût d'un achat : prix exact donné par le fournisseur si possible, sinon estimation du compte. */
async function estimate(acc: ProviderAccount, client: ProviderClient, p: BuyRequest) {
  try {
    const q = await client.quoteUsd(p);
    if (q && q > 0) return q;
  } catch {
    /* estimation ci-dessous */
  }
  return Math.round(Number(acc.costPerIpMonthUsd) * (Math.max(p.days, 15) / 30) * p.quantity * 100) / 100;
}

export type Purchase =
  | { status: "ready"; proxies: ProvisionedProxy[]; costUsd: number; accountId: string; externalOrderId: string }
  | { status: "pending"; costUsd: number; accountId: string; externalOrderId: string };

/**
 * Achète `quantity` IP en une seule commande (moins cher chez IPRoyal dès 2 IP), en parcourant
 * les comptes actifs par priorité, avec bascule automatique. Le compte utilisé est renvoyé :
 * il faut l'enregistrer sur chaque IP pour pouvoir la prolonger plus tard.
 */
export async function buyWithFailover(p: BuyRequest): Promise<Purchase> {
  // Comptes actifs dont les crédits ne sont pas expirés : priorité, puis crédits qui expirent le plus tôt.
  const accounts = await db.providerAccount.findMany({
    where: { isActive: true, OR: [{ creditsExpireAt: null }, { creditsExpireAt: { gt: new Date() } }] },
    orderBy: [{ priority: "asc" }, { creditsExpireAt: { sort: "asc", nulls: "last" } }, { balanceUsd: "desc" }],
  });
  const tried: string[] = [];
  for (const acc of accounts) {
    let client: ProviderClient;
    try {
      client = clientFor(acc, "spend");
    } catch (e) {
      tried.push(e instanceof Error ? e.message : String(e));
      continue;
    }
    const est = await estimate(acc, client, p);
    if (!(await reserve(acc.id, est, true))) {
      tried.push(`${acc.label}: solde insuffisant (${Number(acc.balanceUsd).toFixed(2)} $ pour ${est.toFixed(2)} $)`);
      continue;
    }
    try {
      const r = await client.buy(p);
      const costUsd = await settle(acc, est, r.costUsd);
      return { ...r, costUsd, accountId: acc.id };
    } catch (e) {
      // Commande peut-être créée chez le fournisseur : on garde la réservation et on n'essaie pas ailleurs.
      if (e instanceof ProviderError && e.kind === "UNCERTAIN") throw e;
      await refund(acc.id, est);
      tried.push(e instanceof Error ? e.message : String(e));
      if (e instanceof ProviderError && (e.kind === "INSUFFICIENT_BALANCE" || e.kind === "AUTH"))
        await autoDisable(acc, e.kind === "AUTH" ? "Clé API refusée" : "Solde insuffisant chez le fournisseur");
      // OUT_OF_STOCK / OTHER : on tente simplement le compte suivant.
    }
  }
  throw new Error(`Aucun compte fournisseur n'a pu livrer. ${tried.join(" | ") || "Aucun compte actif."}`);
}

/** Relit une commande passée dont les identifiants n'étaient pas encore prêts. */
export async function pollOnAccount(accountId: string, externalOrderId: string, quantity: number) {
  const acc = await db.providerAccount.findUniqueOrThrow({ where: { id: accountId } });
  return clientFor(acc, "spend").poll(externalOrderId, quantity);
}

/** Prolongation : TOUJOURS via le compte d'origine (sinon l'IP ne peut pas être conservée), même s'il est désactivé. */
export async function extendOnAccount(accountId: string, p: { externalOrderId: string; ipAddress: string; days: number; planId?: number | null }) {
  const acc = await db.providerAccount.findUniqueOrThrow({ where: { id: accountId } });
  const client = clientFor(acc, "spend");
  const est = Math.round(Number(acc.costPerIpMonthUsd) * (Math.max(p.days, 15) / 30) * 100) / 100;
  if (!(await reserve(acc.id, est, false)))
    throw new Error(`Compte ${acc.label} : solde insuffisant pour prolonger (${est.toFixed(2)} $ requis). Rechargez ce compte puis relancez.`);
  try {
    const r = await client.extend(p);
    return { expiresAt: r.expiresAt, externalOrderId: r.externalOrderId, costUsd: await settle(acc, est, r.costUsd) };
  } catch (e) {
    if (!(e instanceof ProviderError && e.kind === "UNCERTAIN")) await refund(acc.id, est);
    throw e;
  }
}

export async function replaceOnAccount(accountId: string, externalOrderId: string): Promise<ProvisionedProxy> {
  const acc = await db.providerAccount.findUniqueOrThrow({ where: { id: accountId } });
  return (await clientFor(acc, "spend").replace({ externalOrderId })).proxy;
}

/** Resynchronise le solde réel de chaque compte (CRON / bouton admin). Réactive les comptes coupés automatiquement puis rechargés. */
export async function syncBalances() {
  const accounts = await db.providerAccount.findMany();
  const out: { label: string; balance: number | null; error?: string; low?: boolean }[] = [];
  for (const acc of accounts) {
    try {
      const balance = await clientFor(acc).balanceUsd();
      const canServe = balance >= Number(acc.costPerIpMonthUsd);
      const updated = await db.providerAccount.update({
        where: { id: acc.id },
        data: {
          balanceUsd: D(balance),
          lastSyncedAt: new Date(),
          ...(acc.autoDisabled && canServe ? { isActive: true, autoDisabled: false, disabledReason: null } : {}),
        },
      });
      if (updated.isActive && !canServe) await autoDisable(updated, "Solde épuisé");
      out.push({ label: acc.label, balance, low: balance < Number(acc.lowBalanceUsd) });
    } catch (e) {
      out.push({ label: acc.label, balance: null, error: e instanceof Error ? e.message : String(e) });
    }
  }
  const low = out.filter((o) => o.low || o.error);
  if (low.length) await alertAdmin("Comptes fournisseurs à surveiller", low.map((o) => `${o.label}: ${o.error ?? `${o.balance} $`}`).join("\n"));
  return out;
}
