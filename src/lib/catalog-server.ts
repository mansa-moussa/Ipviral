import "server-only";
import { normalizeCatalog, type Catalog, type RawProduct } from "./catalog";
import { decrypt } from "./crypto";
import { db } from "./db";
import snapshot from "./iproyal-snapshot.json";

/**
 * Catalogue IPRoyal en direct : relu au plus toutes les 5 minutes avec la clé d'un compte
 * IPRoyal du pool, gardé en base (Setting) pour survivre aux redémarrages.
 * Si IPRoyal ne répond pas : dernier catalogue connu, sinon l'instantané livré avec le code.
 */
const KEY = "catalog.iproyal";
const TTL_MS = 5 * 60_000;
const BASE = process.env.IPROYAL_API_URL || "https://apid.iproyal.com/v1/reseller";
export const IPROYAL_PRODUCT_ID = Number(process.env.IPROYAL_PRODUCT_ID || 9);

type Stored = { fetchedAt: string; product: RawProduct };
const g = globalThis as unknown as { __cat?: { at: number; cat: Catalog }; __catRefresh?: Promise<Catalog | null> };

/** Clé API d'un compte IPRoyal réel (pas une clé de démo) pour lire le catalogue. */
async function catalogApiKey() {
  if (process.env.IPROYAL_CATALOG_KEY) return process.env.IPROYAL_CATALOG_KEY;
  const accounts = await db.providerAccount.findMany({ where: { provider: "IPROYAL" }, orderBy: [{ isActive: "desc" }, { priority: "asc" }] });
  for (const a of accounts) {
    try {
      const k = decrypt(a.apiKeyEnc);
      if (!k.startsWith("mock:")) return k;
    } catch {
      /* clé illisible : compte suivant */
    }
  }
  return null;
}

export async function fetchIproyalProduct(apiKey: string): Promise<RawProduct> {
  const res = await fetch(`${BASE}/products`, {
    headers: { "X-Access-Token": apiKey, Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`IPRoyal /products ${res.status}`);
  const j = (await res.json()) as { data: (RawProduct & { name: string })[] };
  const p = j.data.find((x) => x.id === IPROYAL_PRODUCT_ID) ?? j.data.find((x) => /isp|static/i.test(x.name));
  if (!p) throw new Error("Produit ISP introuvable chez IPRoyal");
  return { id: p.id, plans: p.plans, locations: p.locations };
}

async function refresh(): Promise<Catalog | null> {
  const key = await catalogApiKey();
  if (!key) return null;
  const product = await fetchIproyalProduct(key);
  const stored: Stored = { fetchedAt: new Date().toISOString(), product };
  const value = JSON.stringify(stored);
  await db.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
  return normalizeCatalog(product, stored.fetchedAt, "live");
}

export async function getCatalog(opts: { force?: boolean } = {}): Promise<Catalog> {
  const now = Date.now();
  if (!opts.force && g.__cat && now - g.__cat.at < 60_000) return g.__cat.cat;

  const row = await db.setting.findUnique({ where: { key: KEY } });
  const stored: Stored | null = row ? JSON.parse(row.value) : null;
  let cat: Catalog | null = stored ? normalizeCatalog(stored.product, stored.fetchedAt, "live") : null;

  if (opts.force || !stored || now - Date.parse(stored.fetchedAt) > TTL_MS) {
    g.__catRefresh ??= refresh().finally(() => (g.__catRefresh = undefined));
    try {
      cat = (await g.__catRefresh) ?? cat;
    } catch (e) {
      console.error("[catalogue] synchro IPRoyal échouée, dernier catalogue conservé :", e instanceof Error ? e.message : e);
      if (opts.force) throw e;
    }
  }
  cat ??= normalizeCatalog(snapshot.product as RawProduct, snapshot.fetchedAt, "snapshot");
  g.__cat = { at: now, cat };
  return cat;
}
