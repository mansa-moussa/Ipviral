import { randomBytes, randomInt } from "crypto";
import { ProviderError, type ProviderClient, type ProvisionedProxy } from "./types";

// Fournisseur simulé (démo et tests). Clé API au format "mock:<solde_initial_usd>[:<cout_ip_30j>]".
// Le solde est tenu en mémoire par clé pour pouvoir tester la bascule entre comptes.
type S = { balance: number; exp: Map<string, Date> };
const state = ((globalThis as unknown as { __mockProv?: Map<string, S> }).__mockProv ??= new Map());
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);
const ip = () => `${randomInt(23, 220)}.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(2, 254)}`;
const rnd = (n: number) => randomBytes(n).toString("hex");

export function mockClient(apiKey: string, label: string): ProviderClient {
  const [, initial = "50", unit = "4"] = apiKey.split(":");
  if (!state.has(apiKey)) state.set(apiKey, { balance: Number(initial), exp: new Map() });
  const s = state.get(apiKey)!;
  const price = (days: number, qty: number) => Math.round(Number(unit) * Math.max(days, 15) / 30 * qty * (qty >= 2 ? 0.75 : 1) * 100) / 100;
  const charge = (cost: number) => {
    if (process.env.MOCK_PROVIDER_FAIL === "1") throw new ProviderError("OTHER", `${label}: fournisseur indisponible (mock)`);
    if (s.balance < cost) throw new ProviderError("INSUFFICIENT_BALANCE", `${label}: solde insuffisant (mock)`);
    s.balance = Math.round((s.balance - cost) * 100) / 100;
    return cost;
  };
  const one = (orderId: string, expiresAt: Date): ProvisionedProxy => ({
    externalOrderId: orderId, ipAddress: ip(), httpPort: 12323, socksPort: 12324, username: `u${rnd(4)}`, password: rnd(8), expiresAt,
  });
  return {
    async quoteUsd({ days, quantity }) {
      return price(days, quantity);
    },
    async buy({ days, quantity, idempotencyKey }) {
      const costUsd = charge(price(days, quantity));
      const id = `${label}_${idempotencyKey}`;
      const expiresAt = addDays(new Date(), days);
      const proxies = Array.from({ length: quantity }, () => one(id, expiresAt));
      for (const p of proxies) s.exp.set(`${id}/${p.ipAddress}`, expiresAt);
      return { status: "ready", proxies, costUsd, externalOrderId: id };
    },
    async poll(externalOrderId) {
      return { status: "pending", costUsd: 0, externalOrderId };
    },
    async extend({ externalOrderId, ipAddress, days }) {
      const costUsd = charge(price(days, 1));
      const k = `${externalOrderId}/${ipAddress}`;
      const base = s.exp.get(k) ?? new Date();
      const expiresAt = addDays(base > new Date() ? base : new Date(), days);
      s.exp.set(k, expiresAt);
      return { expiresAt, costUsd, externalOrderId };
    },
    async replace({ externalOrderId }) {
      return { proxy: one(externalOrderId, addDays(new Date(), 30)) };
    },
    async balanceUsd() {
      return s.balance;
    },
  };
}
