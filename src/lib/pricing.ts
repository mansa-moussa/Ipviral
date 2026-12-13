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

export type Quote = {
  quantity: number;
  durationMonths: Duration;
  unitPrice: number;
  subtotal: number;
  discount: number;
  total: number;
  perIpPerMonth: number;
};

const roundTo100 = (n: number) => Math.round(n / 100) * 100;

export function quote(quantity: number, durationMonths: number): Quote {
  if (!Number.isInteger(quantity) || quantity < MIN_QTY || quantity > MAX_QTY)
    throw new Error(`Quantité invalide (${MIN_QTY}-${MAX_QTY})`);
  if (!isDuration(durationMonths)) throw new Error("Durée invalide (1, 3 ou 6 mois)");

  const unitPrice = BASE_PRICE[durationMonths];
  const subtotal = unitPrice * quantity;
  const tier = VOLUME_TIERS.find((t) => quantity >= t.minQty);
  const total = tier ? roundTo100((subtotal * tier.num) / tier.den) : subtotal;
  return {
    quantity,
    durationMonths,
    unitPrice,
    subtotal,
    discount: subtotal - total,
    total,
    perIpPerMonth: Math.round(total / quantity / durationMonths),
  };
}

export const formatFcfa = (n: number) =>
  new Intl.NumberFormat("fr-FR").format(n).replace(/ | /g, " ") + " FCFA";
