import { classifyHttpError, ProviderError, type ProviderClient, type ProvisionedProxy } from "./types";

/**
 * Adaptateur IPRoyal (API revendeur, proxies ISP statiques).
 * ⚠️ HYPOTHÈSES à valider sur la doc officielle IPRoyal : URL de base, en-tête d'auth,
 * identifiants produit/plan/localisation, forme des réponses. IPRoyal raisonne en
 * product_id / plan_id / location_id : la correspondance pays → location_id est
 * dans IPROYAL_LOCATIONS (JSON en variable d'environnement), plan par durée dans IPROYAL_PLANS.
 */
const BASE = process.env.IPROYAL_API_URL ?? "https://apid.iproyal.com/v1/reseller";

function cfgJson(name: string): Record<string, string | number> {
  try {
    return JSON.parse(process.env[name] ?? "{}");
  } catch {
    throw new Error(`${name} n'est pas un JSON valide`);
  }
}

function mapProxy(raw: Record<string, unknown>, orderId: string, expires: unknown): ProvisionedProxy {
  return {
    externalOrderId: orderId,
    ipAddress: String(raw.ip),
    httpPort: Number(raw.port_http ?? raw.http_port ?? raw.port),
    socksPort: Number(raw.port_socks5 ?? raw.socks5_port ?? raw.port),
    username: String(raw.username),
    password: String(raw.password),
    expiresAt: new Date(String(expires ?? raw.expire_date)),
  };
}

export function iproyalClient(apiKey: string, label: string): ProviderClient {
  async function call(path: string, init?: RequestInit) {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "X-Access-Token": `Bearer ${apiKey}`, "Content-Type": "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const text = await res.text();
    if (!res.ok) throw classifyHttpError(res.status, text, label);
    return text ? JSON.parse(text) : {};
  }
  return {
    async buyOne({ countryCode, city, months }) {
      // IPROYAL_LOCATIONS : clés "US" (ville au hasard) et "US:New York" (ville précise) -> location_id
      const locations = cfgJson("IPROYAL_LOCATIONS");
      const location = city ? locations[`${countryCode}:${city}`] : locations[countryCode];
      const plan = cfgJson("IPROYAL_PLANS")[String(months)];
      if (!location) throw new ProviderError("OUT_OF_STOCK", `${label}: ${city ? `${city}, ` : ""}${countryCode} non disponible`);
      if (!plan) throw new ProviderError("OTHER", `${label}: plan ${months} mois non configuré`);
      const j = await call("/orders", {
        method: "POST",
        body: JSON.stringify({ product_id: Number(process.env.IPROYAL_PRODUCT_ID), product_plan_id: plan, product_location_id: location, quantity: 1, auto_extend: false }),
      });
      const orderId = String(j.id);
      // La livraison des identifiants peut être asynchrone : on relit la commande.
      const detail = j.proxy_data ? j : await call(`/orders/${orderId}`);
      const raw = (detail.proxy_data?.proxies?.[0] ?? detail.proxies?.[0]) as Record<string, unknown> | undefined;
      if (!raw) throw new ProviderError("OTHER", `${label}: identifiants pas encore disponibles pour la commande ${orderId}`);
      return { proxy: mapProxy(raw, orderId, detail.expire_date), costUsd: Number(detail.total_price ?? detail.price ?? 0) };
    },
    async extend({ externalOrderId, months }) {
      const plan = cfgJson("IPROYAL_PLANS")[String(months)];
      const j = await call(`/orders/${externalOrderId}/extend`, { method: "POST", body: JSON.stringify({ product_plan_id: plan }) });
      return { expiresAt: new Date(j.expire_date), costUsd: Number(j.total_price ?? j.price ?? 0) };
    },
    async replace({ externalOrderId }) {
      // TODO(IPRoyal) : vérifier si le remplacement d'IP est exposé par l'API ou nécessite le support.
      throw new ProviderError("OTHER", `${label}: remplacement automatique non disponible (commande ${externalOrderId}), à traiter via le support`);
    },
    async balanceUsd() {
      const j = await call("/balance");
      return Number(j.balance ?? j);
    },
  };
}
