import { randomBytes, randomInt } from "crypto";
import type { ProxyProvider } from "./types";

const addMonths = (d: Date, m: number) => { const r = new Date(d); r.setMonth(r.getMonth() + m); return r; };
const ip = () => `${randomInt(23, 220)}.${randomInt(0, 255)}.${randomInt(0, 255)}.${randomInt(2, 254)}`;
const rnd = (n: number) => randomBytes(n).toString("hex");
const exp = new Map<string, Date>();

export const mockProvider: ProxyProvider = {
  name: "MOCK",
  async buyOne({ months, idempotencyKey }) {
    if (process.env.MOCK_PROVIDER_FAIL === "1") throw new Error("Mock: fournisseur indisponible");
    const id = `pw_${idempotencyKey}`;
    const expiresAt = addMonths(new Date(), months);
    exp.set(id, expiresAt);
    return {
      costUsd: 1.38 * months,
      proxy: { providerOrderId: id, ipAddress: ip(), httpPort: 8000 + randomInt(0, 999), socksPort: 9000 + randomInt(0, 999), username: `u${rnd(4)}`, password: rnd(8), expiresAt },
    };
  },
  async extend({ providerOrderId, months }) {
    const base = exp.get(providerOrderId) ?? new Date();
    const expiresAt = addMonths(base > new Date() ? base : new Date(), months);
    exp.set(providerOrderId, expiresAt);
    return { expiresAt, costUsd: 1.38 * months };
  },
  async replace({ providerOrderId }) {
    return {
      proxy: { providerOrderId, ipAddress: ip(), httpPort: 8000 + randomInt(0, 999), socksPort: 9000 + randomInt(0, 999), username: `u${rnd(4)}`, password: rnd(8), expiresAt: exp.get(providerOrderId) ?? addMonths(new Date(), 1) },
    };
  },
  async balanceUsd() {
    return 57.4;
  },
};
