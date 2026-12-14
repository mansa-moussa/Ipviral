import { Duration, isDuration, MAX_QTY, MIN_QTY } from "./catalog";

/** Prix public d'UNE IP selon la durée (FCFA). */
export const BASE_PRICE: Record<Duration, number> = { 1: 3000, 3: 7500, 6: 13500 };

/**
 * Remise volume, exprimée en fraction exacte pour retomber pile sur la grille :
 * 3 IP × 1 mois = 9 000 × 8/9 = 8 000 ; 5 IP × 1 mois = 15 000 × 5/6 = 12 500.
 * Appliquée aussi aux durées 3 et 6 mois (la grille ne le précisait pas).
 */
export const VOLUME_TIERS = [
  { minQty: 5, num: 5, den: 6 },
  { minQty: 3, num: 8, den: 9 },
] as const;

/** Suppléments par IP et par mois (FCFA). Valeurs par défaut, modifiables dans l'admin. */
export type Surcharges = { city: number; clean: number };
export const DEFAULT_SURCHARGES: Surcharges = { city: 500, clean: 2000 };
export type Options = { city?: boolean; clean?: boolean };

export type Quote = {
  quantity: number;
  durationMonths: Duration;
  unitPrice: number;
  subtotal: number;
  discount: number;
  total: number;
  perIpPerMonth: number;
  cityFee: number;
  cleanFee: number;
};

const roundTo100 = (n: number) => Math.round(n / 100) * 100;

/**
 * Prix total. La remise volume s'applique au prix de base ; les options (ville, IP vierge)
 * s'ajoutent ensuite, par IP et par mois, sans remise.
 */
export function quote(quantity: number, durationMonths: number, opts: Options = {}, s: Surcharges = DEFAULT_SURCHARGES): Quote {
  if (!Number.isInteger(quantity) || quantity < MIN_QTY || quantity > MAX_QTY)
    throw new Error(`Quantité invalide (${MIN_QTY}-${MAX_QTY})`);
  if (!isDuration(durationMonths)) throw new Error("Durée invalide (1, 3 ou 6 mois)");

  const unitPrice = BASE_PRICE[durationMonths];
  const subtotal = unitPrice * quantity;
  const tier = VOLUME_TIERS.find((t) => quantity >= t.minQty);
  const base = tier ? roundTo100((subtotal * tier.num) / tier.den) : subtotal;
  const cityFee = opts.city ? s.city * quantity * durationMonths : 0;
  const cleanFee = opts.clean ? s.clean * quantity * durationMonths : 0;
  const total = base + cityFee + cleanFee;
  return {
    quantity,
    durationMonths,
    unitPrice,
    subtotal,
    discount: subtotal - base,
    total,
    perIpPerMonth: Math.round(total / quantity / durationMonths),
    cityFee,
    cleanFee,
  };
}

export const formatFcfa = (n: number) =>
  new Intl.NumberFormat("fr-FR").format(n).replace(/ | /g, " ") + " FCFA";
