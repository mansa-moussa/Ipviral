import { classifyHttpError, ProviderError, type ProviderClient, type ProvisionedProxy } from "./types";

/**
 * Adaptateur ProxyWing.
 * ⚠️ Chemins et noms de champs = HYPOTHÈSES à aligner sur la doc revendeur ProxyWing
 * (Create Order, Extend Order, Replace IP, Get Proxy Details, Balance).
 */
const BASE = process.env.PROXYWING_API_URL || "https://api.proxywing.com/v1";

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
  // ProxyWing raisonne en mois : 24 h et 30 j -> 1 mois, 60 j -> 2 mois, 90 j -> 3 mois.
  const months = (days: number) => Math.max(1, Math.round(days / 30));
  async function buyOne(countryCode: string, city: string | null | undefined, days: number, idempotencyKey: string) {
    const j = await call("/orders/isp", {
      method: "POST",
      idempotencyKey,
      // TODO(ProxyWing) : vérifier le nom du champ ville (ou l'ID de localisation) dans leur doc.
      body: JSON.stringify({ country: countryCode, ...(city ? { city } : {}), quantity: 1, period_months: months(days), protocols: ["http", "socks5"] }),
    });
    const orderId = String(j.order_id ?? j.id);
    const raw = (j.proxies?.[0] ?? (await call(`/orders/${orderId}`)).proxies?.[0]) as Record<string, unknown>;
    return { proxy: mapProxy(raw, orderId), costUsd: Number(j.price ?? j.cost ?? 0) };
  }
  return {
    async quoteUsd() {
      return null;
    },
    // Une commande ProxyWing par IP : chaque IP se prolonge ensuite séparément.
    async buy({ countryCode, city, days, quantity, idempotencyKey }) {
      const proxies: ProvisionedProxy[] = [];
      let costUsd = 0;
      for (let i = 0; i < quantity; i++) {
        const r = await buyOne(countryCode, city, days, `${idempotencyKey}-${i}`);
        proxies.push(r.proxy);
        costUsd += r.costUsd;
      }
      return { status: "ready", proxies, costUsd, externalOrderId: proxies[0]?.externalOrderId ?? "" };
    },
    async poll(externalOrderId) {
      throw new ProviderError("OTHER", `${label}: suivi de commande non pris en charge (${externalOrderId})`);
    },
    async extend({ externalOrderId, days }) {
      const j = await call(`/orders/${externalOrderId}/extend`, { method: "POST", body: JSON.stringify({ period_months: months(days) }) });
      return { expiresAt: new Date(j.expires_at), costUsd: Number(j.price ?? j.cost ?? 0), externalOrderId };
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
