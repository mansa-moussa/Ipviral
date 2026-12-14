export type ProvisionedProxy = {
  externalOrderId: string;
  ipAddress: string;
  httpPort: number;
  socksPort: number;
  username: string;
  password: string;
  expiresAt: Date;
};

/** Erreurs typées : le routeur décide de basculer ou non selon `kind`. */
export class ProviderError extends Error {
  constructor(public kind: "INSUFFICIENT_BALANCE" | "OUT_OF_STOCK" | "AUTH" | "OTHER", message: string) {
    super(message);
  }
}

/** Client pour UN compte fournisseur (une clé API). */
export interface ProviderClient {
  buyOne(p: { countryCode: string; city?: string | null; months: number; idempotencyKey: string }): Promise<{ proxy: ProvisionedProxy; costUsd: number }>;
  extend(p: { externalOrderId: string; months: number }): Promise<{ expiresAt: Date; costUsd: number }>;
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
