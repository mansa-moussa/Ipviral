export const COUNTRIES = [
  { code: "US", name: "États-Unis", flag: "🇺🇸", cities: ["New York", "Los Angeles", "Miami", "Chicago", "Dallas", "Atlanta", "Seattle"] },
  { code: "FR", name: "France", flag: "🇫🇷", cities: ["Paris", "Marseille", "Lyon"] },
  { code: "GB", name: "Royaume-Uni", flag: "🇬🇧", cities: ["Londres", "Manchester"] },
  { code: "CA", name: "Canada", flag: "🇨🇦", cities: ["Toronto", "Montréal", "Vancouver"] },
  { code: "DE", name: "Allemagne", flag: "🇩🇪", cities: ["Francfort", "Berlin", "Munich"] },
] as const;

/** Ville valide pour ce pays ? (null/"" = ville au hasard, toujours valide) */
export function isCity(countryCode: string, city: string | null | undefined) {
  if (!city) return true;
  return (country(countryCode)?.cities as readonly string[] | undefined)?.includes(city) ?? false;
}

export type CountryCode = (typeof COUNTRIES)[number]["code"];
export const DURATIONS = [1, 3, 6] as const;
export type Duration = (typeof DURATIONS)[number];
export const MIN_QTY = 1;
export const MAX_QTY = 20;

export function country(code: string) {
  return COUNTRIES.find((c) => c.code === code);
}
export function isCountry(code: string): code is CountryCode {
  return COUNTRIES.some((c) => c.code === code);
}
export function isDuration(n: number): n is Duration {
  return (DURATIONS as readonly number[]).includes(n);
}
