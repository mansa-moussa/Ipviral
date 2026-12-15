export type ProvisionedProxy = {
  externalOrderId: string;
  ipAddress: string;
  httpPort: number;
  socksPort: number;
  username: string;
  password: string;
  expiresAt: Date;
};

/** Ce qu'on veut acheter : localisation et durée telles que le catalogue IPRoyal les décrit. */
export type BuyRequest = {
  countryCode: string;
  city?: string | null;
  locationId?: number | null; // identifiant IPRoyal du pays ou de la ville
  planId?: number | null; // identifiant IPRoyal de la durée
  days: number;
  quantity: number;
  idempotencyKey: string;
};

/** Résultat d'un achat : IP livrées, ou commande passée dont les identifiants arrivent plus tard. */
export type BuyResult =
  | { status: "ready"; proxies: ProvisionedProxy[]; costUsd: number; externalOrderId: string }
  | { status: "pending"; costUsd: number; externalOrderId: string };

/**
 * Erreurs typées : le routeur décide de basculer ou non selon `kind`.
 * UNCERTAIN = on ne sait pas si la commande a été créée (coupure réseau) : surtout ne pas racheter.
 */
export class ProviderError extends Error {
  constructor(public kind: "INSUFFICIENT_BALANCE" | "OUT_OF_STOCK" | "AUTH" | "UNCERTAIN" | "UNSUPPORTED" | "OTHER", message: string) {
    super(message);
  }
}

/** Client pour UN compte fournisseur (une clé API). */
export interface ProviderClient {
  quoteUsd(p: BuyRequest): Promise<number | null>;
  buy(p: BuyRequest): Promise<BuyResult>;
  poll(externalOrderId: string, quantity: number): Promise<BuyResult>;
  extend(p: { externalOrderId: string; ipAddress: string; days: number; planId?: number | null }): Promise<{ expiresAt: Date; costUsd: number; externalOrderId: string }>;
  replace(p: { externalOrderId: string }): Promise<{ proxy: ProvisionedProxy }>;
  balanceUsd(): Promise<number>;
}

export function classifyHttpError(status: number, body: string, label: string) {
  const b = body.toLowerCase();
  if (status === 401 || status === 403) return new ProviderError("AUTH", `${label}: clé API refusée (${status})`);
  if (status === 402 || /insufficient|balance|not enough|funds/.test(b)) return new ProviderError("INSUFFICIENT_BALANCE", `${label}: solde insuffisant`);
  if (/out of stock|unavailable|no available|not available/.test(b)) return new ProviderError("OUT_OF_STOCK", `${label}: stock indisponible`);
  return new ProviderError("OTHER", `${label} ${status}: ${body.slice(0, 300)}`);
}
