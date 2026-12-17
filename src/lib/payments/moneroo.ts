import { hmacSha256Hex, safeEqualHex } from "./hmac";
import type { PaymentGateway } from "./types";

// Aligné sur https://docs.moneroo.io (17/12/2026) : POST /v1/payments/initialize, GET /v1/payments/{id}/verify,
// statuts initiated | pending | success | failed | cancelled, signature HMAC-SHA256 hex dans X-Moneroo-Signature.
const API = "https://api.moneroo.io/v1";

function key() {
  const k = process.env.MONEROO_SECRET_KEY;
  if (!k) throw new Error("MONEROO_SECRET_KEY manquant");
  return k;
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key()}`, "Content-Type": "application/json", Accept: "application/json", ...init?.headers },
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Moneroo ${path} ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

export const moneroo: PaymentGateway = {
  name: "MONEROO",

  async initialize(i) {
    // Prénom tiré de l'email, lettres seulement (les passerelles refusent souvent chiffres et symboles).
    const local = i.customerEmail.split("@")[0].replace(/[^\p{L}]+/gu, " ").trim().replace(/\s+/g, " ").slice(0, 40) || "Client";
    // Moneroo n'accepte que des valeurs texte non vides dans metadata (une chaîne vide devient null chez eux).
    const metadata = Object.fromEntries(
      Object.entries({ ...i.metadata, orderId: i.orderId })
        .filter(([, v]) => v !== null && v !== undefined && String(v) !== "")
        .map(([k, v]) => [k, String(v)]),
    );
    const json = await call("/payments/initialize", {
      method: "POST",
      body: JSON.stringify({
        amount: i.amount,
        currency: i.currency,
        description: i.description,
        return_url: i.returnUrl,
        customer: { email: i.customerEmail, first_name: local, last_name: "IPviral" },
        metadata,
      }),
    });
    return { providerTxId: json.data.id, checkoutUrl: json.data.checkout_url };
  },

  verifyWebhookSignature(raw, headers) {
    const secret = process.env.MONEROO_WEBHOOK_SECRET;
    const sig = headers.get("x-moneroo-signature");
    if (!secret || !sig) return false;
    if (safeEqualHex(hmacSha256Hex(secret, raw), sig)) return true;
    // Leur exemple Node signe JSON.stringify(corps) : on accepte aussi cette forme.
    try { return safeEqualHex(hmacSha256Hex(secret, JSON.stringify(JSON.parse(raw))), sig); } catch { return false; }
  },

  parseWebhook(raw) {
    const j = JSON.parse(raw);
    return { providerTxId: j?.data?.id ?? null, eventType: j?.event ?? null };
  },

  async verify(id) {
    const { data } = await call(`/payments/${encodeURIComponent(id)}/verify`);
    const s = String(data.status);
    return {
      providerTxId: data.id,
      status: s === "success" ? "success" : s === "pending" || s === "initiated" ? "pending" : "failed",
      amount: Number(data.amount),
      currency: String(data.currency?.code ?? data.currency),
      orderId: data.metadata?.orderId ?? null,
    };
  },
};
