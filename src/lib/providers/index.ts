import "server-only";
import { Prisma, type ProviderAccount } from "@prisma/client";
import { decrypt } from "../crypto";
import { mocksAllowed } from "../env";
import { db } from "../db";
import { alertAdmin } from "../email";
import { iproyalClient } from "./iproyal";
import { mockClient } from "./mock";
import { proxywingClient } from "./proxywing";
import { ProviderError, type ProviderClient, type ProvisionedProxy } from "./types";

const D = (n: number) => new Prisma.Decimal(n.toFixed(2));

export function clientFor(acc: ProviderAccount): ProviderClient {
  const key = decrypt(acc.apiKeyEnc);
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

/**
 * Achète une IP en parcourant les comptes actifs par priorité, avec bascule automatique.
 * Retourne aussi le compte utilisé, à enregistrer sur le proxy (providerAccountId).
 */
export async function buyWithFailover(p: { countryCode: string; city?: string | null; months: number; idempotencyKey: string }) {
  const accounts = await db.providerAccount.findMany({ where: { isActive: true }, orderBy: [{ priority: "asc" }, { balanceUsd: "desc" }] });
  const tried: string[] = [];
  for (const acc of accounts) {
    const est = Number(acc.costPerIpMonthUsd) * p.months;
    if (!(await reserve(acc.id, est, true))) {
      tried.push(`${acc.label}: solde estimé insuffisant`);
      continue;
    }
    try {
      const { proxy, costUsd } = await clientFor(acc).buyOne(p);
      const cost = await settle(acc, est, costUsd);
      return { proxy, costUsd: cost, accountId: acc.id };
    } catch (e) {
      await refund(acc.id, est);
      const msg = e instanceof Error ? e.message : String(e);
      tried.push(msg);
      if (e instanceof ProviderError && (e.kind === "INSUFFICIENT_BALANCE" || e.kind === "AUTH"))
        await autoDisable(acc, e.kind === "AUTH" ? "Clé API refusée" : "Solde insuffisant chez le fournisseur");
      // OUT_OF_STOCK / OTHER : on tente simplement le compte suivant.
    }
  }
  throw new Error(`Aucun compte fournisseur n'a pu livrer. ${tried.join(" | ") || "Aucun compte actif."}`);
}

/** Prolongation : TOUJOURS via le compte d'origine (sinon l'IP ne peut pas être conservée), même s'il est désactivé. */
export async function extendOnAccount(accountId: string, externalOrderId: string, months: number) {
  const acc = await db.providerAccount.findUniqueOrThrow({ where: { id: accountId } });
  const est = Number(acc.costPerIpMonthUsd) * months;
  if (!(await reserve(acc.id, est, false)))
    throw new Error(`Compte ${acc.label} : solde insuffisant pour prolonger (${est.toFixed(2)} $ requis). Rechargez ce compte puis relancez.`);
  try {
    const r = await clientFor(acc).extend({ externalOrderId, months });
    return { expiresAt: r.expiresAt, costUsd: await settle(acc, est, r.costUsd) };
  } catch (e) {
    await refund(acc.id, est);
    throw e;
  }
}

export async function replaceOnAccount(accountId: string, externalOrderId: string): Promise<ProvisionedProxy> {
  const acc = await db.providerAccount.findUniqueOrThrow({ where: { id: accountId } });
  return (await clientFor(acc).replace({ externalOrderId })).proxy;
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
