import type { ProvisionedProxy, ProxyProvider } from "./types";

/**
 * Adaptateur ProxyWing.
 * ⚠️ Les chemins et noms de champs ci-dessous sont des HYPOTHÈSES à aligner sur la
 * documentation revendeur ProxyWing (Create Order, Extend Order, Replace IP,
 * Get Proxy Details, Balance). Toute la correspondance est isolée dans `mapProxy`
 * et dans les appels `call(...)` : c'est le seul fichier à modifier.
 */
function cfg() {
  const url = process.env.PROXYWING_API_URL;
  const key = process.env.PROXYWING_API_KEY;
  if (!url || !key) throw new Error("PROXYWING_API_URL / PROXYWING_API_KEY manquants");
  return { url, key };
}

async function call(path: string, init?: RequestInit & { idempotencyKey?: string }) {
  const { url, key } = cfg();
  const res = await fetch(`${url}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(init?.idempotencyKey ? { "Idempotency-Key": init.idempotencyKey } : {}),
      ...init?.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`ProxyWing ${path} ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

// TODO(ProxyWing): adapter aux vrais champs de la réponse.
function mapProxy(raw: Record<string, unknown>, orderId: string): ProvisionedProxy {
  return {
    providerOrderId: orderId,
    ipAddress: String(raw.ip),
    httpPort: Number(raw.http_port ?? raw.port),
    socksPort: Number(raw.socks5_port ?? raw.socks_port ?? raw.port),
    username: String(raw.username ?? raw.login),
    password: String(raw.password),
    expiresAt: new Date(String(raw.expires_at)),
  };
}

export const proxywing: ProxyProvider = {
  name: "PROXYWING",
  async buyOne({ countryCode, months, idempotencyKey }) {
    const j = await call("/orders/isp", {
      method: "POST",
      idempotencyKey,
      body: JSON.stringify({ country: countryCode, quantity: 1, period_months: months, protocols: ["http", "socks5"] }),
    });
    const orderId = String(j.order_id ?? j.id);
    const raw = (j.proxies?.[0] ?? (await call(`/orders/${orderId}`)).proxies?.[0]) as Record<string, unknown>;
    return { proxy: mapProxy(raw, orderId), costUsd: Number(j.price ?? j.cost ?? 0) };
  },
  async extend({ providerOrderId, months }) {
    const j = await call(`/orders/${providerOrderId}/extend`, { method: "POST", body: JSON.stringify({ period_months: months }) });
    return { expiresAt: new Date(j.expires_at), costUsd: Number(j.price ?? j.cost ?? 0) };
  },
  async replace({ providerOrderId }) {
    const j = await call(`/orders/${providerOrderId}/replace`, { method: "POST" });
    return { proxy: mapProxy(j.proxies?.[0] ?? j, providerOrderId) };
  },
  async balanceUsd() {
    const j = await call("/balance");
    return Number(j.balance ?? j.amount);
  },
};
