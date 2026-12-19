import "server-only";
import { db } from "./db";
import { DEFAULT_PRICES, optionFee, type Prices } from "./pricing";

const PLAN = "price.plan.";
const CITY = "price.city.";
const CLEAN = "price.clean.";
// Anciennes clés (supplément pour 30 jours, proratisé) : servent de valeur de départ.
const LEGACY_CITY = "price.citySurchargeFcfa";
const LEGACY_CLEAN = "price.cleanSurchargeFcfa";

/** Nos prix, modifiables dans l'admin (sinon valeurs par défaut). */
export async function getPrices(days: number[] = [1, 30, 60, 90]): Promise<Prices> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "price." } } });
  const num = (v: string | undefined) => {
    const n = Number(v);
    return v !== undefined && Number.isInteger(n) && n >= 0 ? n : undefined;
  };
  const map = (prefix: string) => {
    const out: Record<number, number> = {};
    for (const r of rows) if (r.key.startsWith(prefix)) { const n = num(r.value); if (n !== undefined) out[Number(r.key.slice(prefix.length))] = n; }
    return out;
  };
  const plans = { ...DEFAULT_PRICES.plans, ...map(PLAN) };
  const city = map(CITY), clean = map(CLEAN);
  const legacyCity = num(rows.find((r) => r.key === LEGACY_CITY)?.value);
  const legacyClean = num(rows.find((r) => r.key === LEGACY_CLEAN)?.value);
  for (const d of days) {
    if (city[d] === undefined && legacyCity !== undefined) city[d] = optionFee(legacyCity, d);
    if (clean[d] === undefined && legacyClean !== undefined) clean[d] = optionFee(legacyClean, d);
  }
  return { plans, city, clean };
}

export async function setPrices(p: Prices) {
  const entries: [string, number][] = [
    ...Object.entries(p.plans).map(([d, v]) => [`${PLAN}${d}`, v] as [string, number]),
    ...Object.entries(p.city).map(([d, v]) => [`${CITY}${d}`, v] as [string, number]),
    ...Object.entries(p.clean).map(([d, v]) => [`${CLEAN}${d}`, v] as [string, number]),
  ];
  for (const [key, v] of entries) {
    const value = String(v);
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
}

// ---------- Contact du support ----------

export type Support = { email: string; whatsapp: string };
let supportCache: { at: number; value: Support } | null = null;

/** Coordonnées affichées sur le site. Relues toutes les minutes ; vides tant que l'admin ne les a pas saisies. */
export async function getSupport(): Promise<Support> {
  if (supportCache && Date.now() - supportCache.at < 60_000) return supportCache.value;
  const rows = await db.setting.findMany({ where: { key: { in: ["support.email", "support.whatsapp"] } } }).catch(() => []);
  const value = { email: rows.find((r) => r.key === "support.email")?.value ?? "", whatsapp: rows.find((r) => r.key === "support.whatsapp")?.value ?? "" };
  supportCache = { at: Date.now(), value };
  return value;
}

export async function setSupport(v: Support) {
  for (const [key, value] of [["support.email", v.email], ["support.whatsapp", v.whatsapp]]) await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  supportCache = null;
}
