import { describe, expect, it } from "vitest";
import { normalizeCatalog, type RawProduct } from "./catalog";
import snapshot from "./iproyal-snapshot.json";
import { DEFAULT_PRICES, durationLabel, optionFee, quote } from "./pricing";

describe("quote", () => {
  it("prix d'une IP selon la durée IPRoyal", () => {
    expect(quote(1, 30).total).toBe(2000);
    expect(quote(1, 60).total).toBe(3800);
    expect(quote(1, 90).total).toBe(5500);
    expect(quote(1, 1).total).toBe(1000);
  });
  it("remise volume dès 3 et 5 IP", () => {
    expect(quote(3, 30).total).toBe(5300); // 6 000 × 8/9 arrondi à 100
    expect(quote(5, 30).total).toBe(8300); // 10 000 × 5/6 arrondi à 100
  });
  it("options proratisées sur la durée, sans remise", () => {
    expect(optionFee(500, 30)).toBe(500);
    expect(optionFee(500, 90)).toBe(1500);
    expect(optionFee(500, 1)).toBe(20);
    const q = quote(2, 60, { city: true, clean: true });
    expect(q.cityFee).toBe(2000);
    expect(q.cleanFee).toBe(8000);
    // Montants saisis dans l'admin pour une durée : pris tels quels, sans prorata.
    const r = quote(2, 60, { city: true, clean: true }, { ...DEFAULT_PRICES, city: { 60: 700 }, clean: { 60: 3000 } });
    expect(r.cityFee).toBe(1400);
    expect(r.cleanFee).toBe(6000);
    expect(q.total).toBe(7600 + 2000 + 8000);
  });
  it("prix réglés dans l'admin", () => {
    expect(quote(1, 30, {}, { ...DEFAULT_PRICES, plans: { 30: 2500 } }).total).toBe(2500);
  });
  it("rejette les entrées invalides", () => {
    expect(() => quote(0, 30)).toThrow();
    expect(() => quote(21, 30)).toThrow();
    expect(() => quote(1, 0)).toThrow();
  });
  it("libellés de durée", () => {
    expect(durationLabel(1)).toBe("24 heures");
    expect(durationLabel(30)).toBe("1 mois");
    expect(durationLabel(90)).toBe("3 mois");
  });
});

describe("catalogue IPRoyal", () => {
  const cat = normalizeCatalog(snapshot.product as RawProduct, snapshot.fetchedAt, "snapshot");
  it("reprend les 44 pays et les 4 durées", () => {
    expect(cat.countries).toHaveLength(44);
    expect(cat.plans.map((p) => p.days)).toEqual([1, 30, 60, 90]);
    expect(cat.countries.filter((c) => !c.inStock)).toHaveLength(13);
  });
  it("pays en stock d'abord, marchés créateurs en tête", () => {
    expect(cat.countries.slice(0, 5).map((c) => c.code)).toEqual(["US", "GB", "DE", "FR", "ES"]);
    expect(cat.countries.find((c) => c.code === "CA")?.inStock).toBe(false);
  });
  it("villes fusionnées et nommées en français, stock respecté", () => {
    const de = cat.countries.find((c) => c.code === "DE")!;
    expect(de.cities.filter((c) => c.inStock).map((c) => c.name)).toEqual(["Berlin", "Cologne", "Francfort"]);
    expect(de.cities.find((c) => c.name === "Munich")?.inStock).toBe(false);
    expect(new Set(de.cities.map((c) => c.name)).size).toBe(de.cities.length);
  });
});
