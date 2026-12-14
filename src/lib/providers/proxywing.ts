import { classifyHttpError, type ProviderClient, type ProvisionedProxy } from "./types";

/**
 * Adaptateur ProxyWing.
 * ⚠️ Chemins et noms de champs = HYPOTHÈSES à aligner sur la doc revendeur ProxyWing
 * (Create Order, Extend Order, Replace IP, Get Proxy Details, Balance).
 */
const BASE = process.env.PROXYWING_API_URL ?? "https://api.proxywing.com/v1";

function mapProxy(raw: Record<string, unknown>, orderId: string): ProvisionedProxy {
  return {
    externalOrderId: orderId,
    ipAddress: String(raw.ip),
    httpPort: Number(raw.http_port ?? raw.port),
    socksPort: Number(raw.socks5_port ?? raw.socks_port ?? raw.port),
    username: String(raw.username ?? raw.login),
    password: String(raw.password),
    expiresAt: new Date(String(raw.expires_at)),
  };
}

export function proxywingClient(apiKey: string, label: string): ProviderClient {
  async function call(path: string, init?: RequestInit & { idempotencyKey?: string }) {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(init?.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
      },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    if (!res.ok) throw classifyHttpError(res.status, text, label);
    return text ? JSON.parse(text) : {};
  }
  return {
    async buyOne({ countryCode, city, months, idempotencyKey }) {
      const j = await call("/orders/isp", {
        method: "POST",
        idempotencyKey,
        // TODO(ProxyWing) : vérifier le nom du champ ville (ou l'ID de localisation) dans leur doc.
        body: JSON.stringify({ country: countryCode, ...(city ? { city } : {}), quantity: 1, period_months: months, protocols: ["http", "socks5"] }),
      });
      const orderId = String(j.order_id ?? j.id);
      const raw = (j.proxies?.[0] ?? (await call(`/orders/${orderId}`)).proxies?.[0]) as Record<string, unknown>;
      return { proxy: mapProxy(raw, orderId), costUsd: Number(j.price ?? j.cost ?? 0) };
    },
    async extend({ externalOrderId, months }) {
      const j = await call(`/orders/${externalOrderId}/extend`, { method: "POST", body: JSON.stringify({ period_months: months }) });
      return { expiresAt: new Date(j.expires_at), costUsd: Number(j.price ?? j.cost ?? 0) };
    },
    async replace({ externalOrderId }) {
      const j = await call(`/orders/${externalOrderId}/replace`, { method: "POST" });
      return { proxy: mapProxy(j.proxies?.[0] ?? j, externalOrderId) };
    },
    async balanceUsd() {
      const j = await call("/balance");
      return Number(j.balance ?? j.amount);
    },
  };
}
