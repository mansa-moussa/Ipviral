import { cityLabel, countryFromProvider } from "./countries";

/**
 * Catalogue vendu sur le site = copie conforme du produit « ISP » d'IPRoyal :
 * mêmes pays, mêmes villes, mêmes ruptures de stock, mêmes durées. Seuls les prix sont les nôtres.
 * Ce fichier ne contient que des types et des fonctions pures (utilisable côté client).
 */
export type Plan = { id: number; days: number; label: string; priceUsd: number };
export type City = { name: string; locationId: number; inStock: boolean };
export type Country = { code: string; name: string; locationId: number; inStock: boolean; cities: City[] };
export type Catalog = { productId: number; fetchedAt: string; source: "live" | "snapshot"; plans: Plan[]; countries: Country[] };

export const MIN_QTY = 1;
export const MAX_QTY = 20;

/** Marchés les plus demandés par les créateurs : affichés en premier. */
const FIRST = ["US", "GB", "DE", "FR", "ES", "IT", "CA", "NL", "CH", "BE", "PT", "IE", "SE", "AT", "JP", "KR", "BR"];

type RawLocation = { id: number; name: string; out_of_stock?: boolean; child_locations?: RawLocation[] };
type RawPlan = { id: number; name: string; price: number };
export type RawProduct = { id: number; plans: RawPlan[]; locations: RawLocation[] };

export const planDays = (name: string) => {
  const n = Number(/(\d+)/.exec(name)?.[1]);
  return Number.isFinite(n) && n > 0 ? n : 30;
};
export const planLabel = (days: number) => (days === 1 ? "24 heures" : `${days} jours`);

export function normalizeCatalog(p: RawProduct, fetchedAt: string, source: Catalog["source"]): Catalog {
  const plans = p.plans
    .map((pl) => ({ id: pl.id, days: planDays(pl.name), label: planLabel(planDays(pl.name)), priceUsd: Number(pl.price) }))
    .sort((a, b) => a.days - b.days);

  const countries = p.locations.map((l) => {
    const c = countryFromProvider(l.name, l.id);
    // IPRoyal liste parfois une ville deux fois (« Berlin » et « Berlin (Berlin) ») : on fusionne
    // et on garde l'identifiant d'une variante en stock.
    const byName = new Map<string, City>();
    for (const ch of l.child_locations ?? []) {
      const name = cityLabel(ch.name);
      const inStock = !ch.out_of_stock && !l.out_of_stock;
      const prev = byName.get(name);
      if (!prev || (!prev.inStock && inStock)) byName.set(name, { name, locationId: ch.id, inStock });
    }
    const cities = [...byName.values()].sort((a, b) => Number(b.inStock) - Number(a.inStock) || a.name.localeCompare(b.name, "fr"));
    return { code: c.code, name: c.name, locationId: l.id, inStock: !l.out_of_stock, cities };
  });

  const rank = (code: string) => (FIRST.includes(code) ? FIRST.indexOf(code) : FIRST.length);
  countries.sort((a, b) => Number(b.inStock) - Number(a.inStock) || rank(a.code) - rank(b.code) || a.name.localeCompare(b.name, "fr"));
  return { productId: p.id, fetchedAt, source, plans, countries };
}

export const findCountry = (cat: Catalog, code: string) => cat.countries.find((c) => c.code === code);
export const findCity = (c: Country | undefined, name: string | null | undefined) => (name ? c?.cities.find((x) => x.name === name) : undefined);
export const findPlan = (cat: Catalog, days: number) => cat.plans.find((p) => p.days === days);

/** Version allégée pour les pages publiques : pays et noms des villes en stock. */
export const explorerCountries = (cat: Catalog) =>
  cat.countries.map((c) => ({ code: c.code, name: c.name, inStock: c.inStock, cities: c.cities.filter((x) => x.inStock).map((x) => x.name) }));
