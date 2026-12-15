import "server-only";
import { db } from "./db";
import { DEFAULT_PRICES, type Prices } from "./pricing";

const CITY = "price.citySurchargeFcfa";
const CLEAN = "price.cleanSurchargeFcfa";
const PLAN = "price.plan.";

/** Nos prix, modifiables dans l'admin (sinon valeurs par défaut). */
export async function getPrices(): Promise<Prices> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: "price." } } });
  const num = (v: string | undefined, d: number) => {
    const n = Number(v);
    return v !== undefined && Number.isInteger(n) && n >= 0 ? n : d;
  };
  const plans = { ...DEFAULT_PRICES.plans };
  for (const r of rows) if (r.key.startsWith(PLAN)) plans[Number(r.key.slice(PLAN.length))] = num(r.value, 0);
  return {
    plans,
    city: num(rows.find((r) => r.key === CITY)?.value, DEFAULT_PRICES.city),
    clean: num(rows.find((r) => r.key === CLEAN)?.value, DEFAULT_PRICES.clean),
  };
}

export async function setPrices(p: { plans: Record<number, number>; city: number; clean: number }) {
  const entries: [string, number][] = [[CITY, p.city], [CLEAN, p.clean], ...Object.entries(p.plans).map(([d, v]) => [`${PLAN}${d}`, v] as [string, number])];
  for (const [key, v] of entries) {
    const value = String(v);
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
}
