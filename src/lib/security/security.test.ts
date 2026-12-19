import { describe, expect, it } from "vitest";
import { fold, matchRank } from "../text";
import { safeNext } from "./next";
import { passwordProblem } from "./password-rules";
import { base32Decode, base32Encode, totpCode, totpStep, verifyTotp } from "./totp";

describe("codes à 6 chiffres", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));
  it("respecte les valeurs de référence (RFC 6238)", () => {
    for (const [t, code] of [[59, "287082"], [1111111109, "081804"], [1234567890, "005924"], [20000000000, "353130"]] as const)
      expect(totpCode(secret, totpStep(t * 1000))).toBe(code);
  });
  it("encode et décode la clé", () => expect(base32Decode(secret).toString()).toBe("12345678901234567890"));
  it("tolère 30 secondes d'écart, pas plus, et refuse un code déjà utilisé", () => {
    const now = 1234567890_000, step = totpStep(now);
    expect(verifyTotp(secret, totpCode(secret, step - 1), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpCode(secret, step - 2), null, now)).toBeNull();
    expect(verifyTotp(secret, totpCode(secret, step), step, now)).toBeNull();
  });
});

describe("redirection après connexion", () => {
  it("garde nos pages", () => expect(safeNext("/dashboard/buy?country=DE&days=30")).toBe("/dashboard/buy?country=DE&days=30"));
  it("refuse tout autre site", () => {
    for (const bad of ["//pirate.com", "/\\pirate.com", "https://pirate.com", "/\t/pirate.com", "javascript:alert(1)", "/.//pirate.com", "/api/auth/google", undefined, 3])
      expect(safeNext(bad)).toBe("/dashboard");
  });
});

describe("règles du mot de passe", () => {
  it("refuse court, répétitif, courant ou tiré de l'email", () => {
    for (const bad of ["court1!", "aaaaaaaaaaaa", "motdepasse123", "Password1234", "é".repeat(40)]) expect(passwordProblem(bad)).toBeTruthy();
    expect(passwordProblem("mansa2026!xyz", "mansa@exemple.com")).toBeTruthy();
  });
  it("accepte une phrase", () => expect(passwordProblem("trois lions dorment ici", "mansa@exemple.com")).toBeNull());
});

describe("recherche de ville", () => {
  it("ignore accents, majuscules et tirets", () => {
    expect(fold("Saint-Étienne")).toBe("saint etienne");
    expect(matchRank("São Paulo", fold("sao"))).toBe(0);
    expect(matchRank("New York", fold("york"))).toBe(1);
    expect(matchRank("Berlin", fold("paris"))).toBe(-1);
  });
});
