import { appUrl } from "@/lib/env";
import { hmacSha256Hex, safeEqualHex } from "./hmac";
import type { PaymentGateway, VerifiedPayment } from "./types";

// Passerelle factice pour le dev : la page /mock-pay simule le guichet Mobile Money.
// État en mémoire du processus (suffisant pour `next dev`).
const store = ((globalThis as unknown as { __mockPay?: Map<string, VerifiedPayment> }).__mockPay ??= new Map());
const secret = () => process.env.AUTH_SECRET ?? "dev";

export const mockGateway: PaymentGateway = {
  name: "MOCK",
  async initialize(i) {
    const id = `mock_${i.orderId}`;
    store.set(id, { providerTxId: id, status: "pending", amount: i.amount, currency: i.currency, orderId: i.orderId });
    return { providerTxId: id, checkoutUrl: `${appUrl()}/mock-pay/${id}` };
  },
  verifyWebhookSignature(raw, headers) {
    const sig = headers.get("x-mock-signature");
    return !!sig && safeEqualHex(hmacSha256Hex(secret(), raw), sig);
  },
  parseWebhook(raw) {
    const j = JSON.parse(raw);
    return { providerTxId: j?.data?.id ?? null, eventType: j?.event ?? null };
  },
  async verify(id) {
    const p = store.get(id);
    if (!p) throw new Error("transaction mock inconnue");
    return p;
  },
};

export function mockSettle(id: string, success: boolean) {
  const p = store.get(id);
  if (!p) throw new Error("transaction mock inconnue");
  p.status = success ? "success" : "failed";
  const body = JSON.stringify({ event: success ? "payment.success" : "payment.failed", data: { id } });
  return { body, signature: hmacSha256Hex(secret(), body) };
}
