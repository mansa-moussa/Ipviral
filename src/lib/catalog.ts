export const COUNTRIES = [
  { code: "US", name: "États-Unis", flag: "🇺🇸" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "GB", name: "Royaume-Uni", flag: "🇬🇧" },
  { code: "CA", name: "Canada", flag: "🇨🇦" },
  { code: "DE", name: "Allemagne", flag: "🇩🇪" },
] as const;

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
