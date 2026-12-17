import { MAX_QTY, MIN_QTY } from "./catalog";

/**
 * Nos prix (FCFA). Les durées viennent d'IPRoyal (24 h, 30, 60, 90 jours…) ; le prix de chaque
 * durée se règle dans l'admin. Valeurs par défaut, sous les prix publics d'IPRoyal
 * (4 $ / 30 j, 7,60 $ / 60 j, 10,80 $ / 90 j, 2 $ / 24 h au 15/12/2026).
 */
export const DEFAULT_PLAN_PRICES: Record<number, number> = { 1: 1000, 30: 2000, 60: 3800, 90: 5500 };
export const defaultPlanPrice = (days: number) => DEFAULT_PLAN_PRICES[days] ?? Math.max(500, Math.round((days / 30) * 2000 / 100) * 100);

/** Remise volume sur le prix de base : 11 % dès 3 IP, 17 % dès 5 IP. */
export const VOLUME_TIERS = [
  { minQty: 5, num: 5, den: 6 },
  { minQty: 3, num: 8, den: 9 },
] as const;

/**
 * Tous les montants sont saisis tels quels dans l'admin, par durée et par IP :
 * prix de base, supplément « ville au choix », supplément « IP vierge ».
 */
export type Prices = { plans: Record<number, number>; city: Record<number, number>; clean: Record<number, number> };
export const DEFAULT_CITY_PER_MONTH = 500;
export const DEFAULT_CLEAN_PER_MONTH = 2000;
export const DEFAULT_PRICES: Prices = { plans: DEFAULT_PLAN_PRICES, city: {}, clean: {} };
export type Options = { city?: boolean; clean?: boolean };

export type Quote = {
  quantity: number;
  days: number;
  unitPrice: number;
  subtotal: number;
  discount: number;
  cityFee: number;
  cleanFee: number;
  total: number;
  perIp: number;
};

const roundTo = (n: number, step: number) => Math.round(n / step) * step;
export const planPrice = (p: Prices, days: number) => p.plans[days] ?? defaultPlanPrice(days);
/** Valeur par défaut d'un supplément quand l'admin ne l'a pas saisi : montant mensuel au prorata, arrondi à 10 F. */
export const optionFee = (perMonth: number, days: number) => roundTo((perMonth * days) / 30, 10);
export const cityPrice = (p: Prices, days: number) => p.city[days] ?? optionFee(DEFAULT_CITY_PER_MONTH, days);
export const cleanPrice = (p: Prices, days: number) => p.clean[days] ?? optionFee(DEFAULT_CLEAN_PER_MONTH, days);

export function quote(quantity: number, days: number, opts: Options = {}, p: Prices = DEFAULT_PRICES): Quote {
  if (!Number.isInteger(quantity) || quantity < MIN_QTY || quantity > MAX_QTY) throw new Error(`Quantité invalide (${MIN_QTY}-${MAX_QTY})`);
  if (!Number.isInteger(days) || days < 1 || days > 400) throw new Error("Durée invalide");
  const unitPrice = planPrice(p, days);
  const subtotal = unitPrice * quantity;
  const tier = VOLUME_TIERS.find((t) => quantity >= t.minQty);
  const base = tier ? roundTo((subtotal * tier.num) / tier.den, 100) : subtotal;
  const cityFee = opts.city ? cityPrice(p, days) * quantity : 0;
  const cleanFee = opts.clean ? cleanPrice(p, days) * quantity : 0;
  const total = base + cityFee + cleanFee;
  return { quantity, days, unitPrice, subtotal, discount: subtotal - base, cityFee, cleanFee, total, perIp: Math.round(total / quantity) };
}

export const formatFcfa = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/ | /g, " ") + " F";
export const durationLabel = (days: number) => (days === 1 ? "24 heures" : days % 30 === 0 && days >= 30 ? `${days / 30} mois` : `${days} jours`);
