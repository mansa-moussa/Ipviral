import { classifyHttpError, ProviderError, type BuyRequest, type BuyResult, type ProviderClient, type ProvisionedProxy } from "./types";

/**
 * Adaptateur IPRoyal, API revendeur v1 (docs.iproyal.com/proxies/isp/api), vérifié le 15/12/2026 :
 * - auth : en-tête X-Access-Token (la clé brute) ;
 * - GET /balance -> nombre ; GET /orders/calculate-pricing -> prix exact sans débit ;
 * - POST /orders {product_id, product_plan_id, product_location_id, quantity} payé sur le solde ;
 * - GET /orders/{id} -> proxy_data.ports {"http|https", socks5} + proxy_data.proxies [{ip, username, password}] ;
 * - POST /orders/{id}/extend {product_plan_id, proxies:[ip]} prolonge une IP précise.
 * Le remplacement d'IP n'existe pas dans l'API : il passe par le support.
 */
const BASE = process.env.IPROYAL_API_URL || "https://apid.iproyal.com/v1/reseller";
const PRODUCT_ID = () => Number(process.env.IPROYAL_PRODUCT_ID || 9);
const POLL_MS = Number(process.env.IPROYAL_POLL_MS ?? 3000);
const POLL_TRIES = Number(process.env.IPROYAL_POLL_TRIES ?? 15);

type RawOrder = {
  id: number;
  status: string;
  expire_date?: string;
  quantity?: number;
  proxy_data?: { ports?: Record<string, number>; proxies?: { ip: string; username: string; password: string }[] };
};

/** IPRoyal renvoie "2027-02-08 20:42:11" (UTC). */
const parseDate = (s?: string) => (s ? new Date(s.includes("T") ? s : `${s.replace(" ", "T")}Z`) : new Date(NaN));

export function toProxies(o: RawOrder): ProvisionedProxy[] {
  const ports = o.proxy_data?.ports ?? {};
  const http = Number(ports["http|https"] ?? ports.http ?? 12323);
  const socks = Number(ports.socks5 ?? 12324);
  return (o.proxy_data?.proxies ?? []).map((p) => ({
    externalOrderId: String(o.id),
    ipAddress: p.ip,
    httpPort: http,
    socksPort: socks,
    username: p.username,
    password: p.password,
    expiresAt: parseDate(o.expire_date),
  }));
}

export function iproyalClient(apiKey: string, label: string): ProviderClient {
  async function call(path: string, init?: RequestInit & { uncertain?: boolean }) {
    let res: Response;
    try {
      res = await fetch(`${BASE}${path}`, {
        ...init,
        headers: { "X-Access-Token": apiKey, "Content-Type": "application/json", Accept: "application/json" },
        cache: "no-store",
        signal: AbortSignal.timeout(25_000),
      });
    } catch (e) {
      const msg = `${label}: IPRoyal injoignable (${e instanceof Error ? e.message : e})`;
      // Sur une création de commande, une coupure ne dit pas si IPRoyal a débité : on ne rachète pas.
      throw new ProviderError(init?.uncertain ? "UNCERTAIN" : "OTHER", init?.uncertain ? `${msg}. Vérifier dans IPRoyal si la commande existe avant de relancer.` : msg);
    }
    const text = await res.text();
    if (!res.ok) throw classifyHttpError(res.status, text, label);
    return text ? JSON.parse(text) : {};
  }

  const result = (o: RawOrder, quantity: number, costUsd: number): BuyResult => {
    const proxies = toProxies(o);
    return proxies.length >= quantity && o.status !== "unpaid"
      ? { status: "ready", proxies, costUsd, externalOrderId: String(o.id) }
      : { status: "pending", costUsd, externalOrderId: String(o.id) };
  };

  async function waitFor(orderId: string, quantity: number, costUsd: number) {
    let r: BuyResult = { status: "pending", costUsd, externalOrderId: orderId };
    for (let i = 0; i < POLL_TRIES && r.status === "pending"; i++) {
      await new Promise((ok) => setTimeout(ok, POLL_MS));
      r = result((await call(`/orders/${orderId}`)) as RawOrder, quantity, costUsd);
    }
    return r;
  }

  const location = (p: BuyRequest) => {
    if (!p.locationId || !p.planId) throw new ProviderError("OUT_OF_STOCK", `${label}: localisation ou durée absente du catalogue IPRoyal`);
    return { product_id: PRODUCT_ID(), product_plan_id: p.planId, product_location_id: p.locationId, quantity: p.quantity };
  };

  return {
    async quoteUsd(p) {
      const q = new URLSearchParams(Object.entries(location(p)).map(([k, v]) => [k, String(v)]));
      const j = await call(`/orders/calculate-pricing?${q}`);
      return Number(j.price ?? j.price_with_vat ?? NaN) || null;
    },
    async buy(p) {
      const cost = (await this.quoteUsd(p)) ?? 0;
      const o = (await call("/orders", { method: "POST", uncertain: true, body: JSON.stringify({ ...location(p), auto_extend: false }) })) as RawOrder;
      const first = result(o, p.quantity, cost);
      return first.status === "ready" ? first : waitFor(String(o.id), p.quantity, cost);
    },
    async poll(externalOrderId, quantity) {
      return result((await call(`/orders/${externalOrderId}`)) as RawOrder, quantity, 0);
    },
    async extend({ externalOrderId, ipAddress, planId }) {
      if (!planId) throw new ProviderError("OTHER", `${label}: durée absente du catalogue IPRoyal`);
      const j = (await call(`/orders/${externalOrderId}/extend`, { method: "POST", uncertain: true, body: JSON.stringify({ product_plan_id: planId, proxies: [ipAddress] }) })) as RawOrder & { price?: number };
      // Prolonger une partie des IP d'une commande peut créer une nouvelle commande chez IPRoyal : on suit son id.
      const id = String(j.id ?? externalOrderId);
      const detail = j.expire_date ? j : ((await call(`/orders/${id}`)) as RawOrder);
      return { expiresAt: parseDate(detail.expire_date), costUsd: Number(j.price ?? 0), externalOrderId: id };
    },
    async replace({ externalOrderId }) {
      throw new ProviderError("UNSUPPORTED", `${label}: IPRoyal ne permet pas de remplacer une IP par l'API (commande ${externalOrderId}) : à traiter avec leur support`);
    },
    async balanceUsd() {
      const j = await call("/balance");
      return Number(typeof j === "number" ? j : (j.balance ?? j));
    },
  };
}
