import "server-only";
import { db } from "./db";
import { DEFAULT_SURCHARGES, type Surcharges } from "./pricing";

const KEYS = { city: "price.citySurchargeFcfa", clean: "price.cleanSurchargeFcfa" } as const;

/** Suppléments ville / IP vierge, modifiables dans l'admin (sinon valeurs par défaut). */
export async function getSurcharges(): Promise<Surcharges> {
  const rows = await db.setting.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const get = (k: string, d: number) => {
    const v = Number(rows.find((r) => r.key === k)?.value);
    return Number.isInteger(v) && v >= 0 ? v : d;
  };
  return { city: get(KEYS.city, DEFAULT_SURCHARGES.city), clean: get(KEYS.clean, DEFAULT_SURCHARGES.clean) };
}

export async function setSurcharges(s: Surcharges) {
  for (const [k, key] of Object.entries(KEYS)) {
    const value = String(s[k as keyof Surcharges]);
    await db.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }
}
