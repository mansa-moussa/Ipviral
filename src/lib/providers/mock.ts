import { randomBytes, randomInt } from "crypto";
import { ProviderError, type ProviderClient } from "./types";

// Fournisseur simulé, uniquement hors production. Clé API au format "mock:<solde_initial_usd>[:<cout_ip_mois>]".
// Le solde est tenu en mémoire par clé pour pouvoir tester la bascule entre comptes.
type S = { balance: number; exp: Map<string, Date> };
const state = ((globalThis as unknown as { __mockProv?: Map<string, S> }).__mockProv ??= new Map());
const addMonths = (d: Date, m: number) => { const r = new Date(d); r.setMonth(r.getMonth() + m); return r; };
const ip = () => `${randomInt(23, 220)}.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(2, 254)}`;
const rnd = (n: number) => randomBytes(n).toString("hex");
const creds = () => ({ ipAddress: ip(), httpPort: 8000 + randomInt(0, 999), socksPort: 9000 + randomInt(0, 999), username: `u${rnd(4)}`, password: rnd(8) });

export function mockClient(apiKey: string, label: string): ProviderClient {
  const [, initial = "50", unit = "1.38"] = apiKey.split(":");
  if (!state.has(apiKey)) state.set(apiKey, { balance: Number(initial), exp: new Map() });
  const s = state.get(apiKey)!;
  const charge = (months: number) => {
    if (process.env.MOCK_PROVIDER_FAIL === "1") throw new ProviderError("OTHER", `${label}: fournisseur indisponible (mock)`);
    const cost = Number(unit) * months;
    if (s.balance < cost) throw new ProviderError("INSUFFICIENT_BALANCE", `${label}: solde insuffisant (mock)`);
    s.balance = Math.round((s.balance - cost) * 100) / 100;
    return cost;
  };
  return {
    async buyOne({ months, idempotencyKey }) {
      const costUsd = charge(months);
      const id = `${label}_${idempotencyKey}`;
      const expiresAt = addMonths(new Date(), months);
      s.exp.set(id, expiresAt);
      return { costUsd, proxy: { externalOrderId: id, ...creds(), expiresAt } };
    },
    async extend({ externalOrderId, months }) {
      const costUsd = charge(months);
      const base = s.exp.get(externalOrderId) ?? new Date();
      const expiresAt = addMonths(base > new Date() ? base : new Date(), months);
      s.exp.set(externalOrderId, expiresAt);
      return { expiresAt, costUsd };
    },
    async replace({ externalOrderId }) {
      return { proxy: { externalOrderId, ...creds(), expiresAt: s.exp.get(externalOrderId) ?? addMonths(new Date(), 1) } };
    },
    async balanceUsd() {
      return s.balance;
    },
  };
}
