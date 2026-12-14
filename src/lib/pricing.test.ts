import { describe, expect, it } from "vitest";
import { quote } from "./pricing";

describe("quote", () => {
  it("respecte la grille du cahier des charges", () => {
    expect(quote(1, 1).total).toBe(3000);
    expect(quote(1, 3).total).toBe(7500);
    expect(quote(1, 6).total).toBe(13500);
    expect(quote(3, 1).total).toBe(8000);
    expect(quote(5, 1).total).toBe(12500);
  });
  it("pas de remise à 2 IP, remise 5+ au-delà", () => {
    expect(quote(2, 1).total).toBe(6000);
    expect(quote(4, 1).discount).toBeGreaterThan(0);
    expect(quote(20, 1).total).toBe(50000);
  });
  it("arrondit à 100 FCFA", () => {
    for (const q of [1, 2, 3, 4, 5, 7, 11, 20]) for (const d of [1, 3, 6]) expect(quote(q, d).total % 100).toBe(0);
  });
  it("ajoute les options ville et IP vierge par IP et par mois, sans remise", () => {
    expect(quote(1, 1, { city: true }).total).toBe(3500);
    expect(quote(1, 3, { clean: true }).total).toBe(7500 + 6000);
    const q = quote(3, 1, { city: true, clean: true });
    expect(q.total).toBe(8000 + 1500 + 6000);
    expect(q.discount).toBe(1000);
    expect(quote(1, 1, { city: true }, { city: 1000, clean: 0 }).total).toBe(4000);
  });
  it("rejette les entrées invalides", () => {
    expect(() => quote(0, 1)).toThrow();
    expect(() => quote(21, 1)).toThrow();
    expect(() => quote(1, 2)).toThrow();
    expect(() => quote(1.5, 1)).toThrow();
  });
});
