import "server-only";
import { createHash } from "crypto";
import { passwordProblem } from "./password-rules";

/**
 * Le mot de passe figure-t-il dans une fuite de données connue ? Seuls les 5 premiers caractères de son
 * empreinte partent vers Have I Been Pwned : le mot de passe ne quitte jamais notre serveur.
 * Si le service ne répond pas, on n'empêche pas le client d'avancer.
 */
export async function isLeaked(password: string): Promise<boolean> {
  const sha = createHash("sha1").update(password, "utf8").digest("hex").toUpperCase();
  try {
    const res = await fetch(`https://api.pwnedpasswords.com/range/${sha.slice(0, 5)}`, {
      headers: { "Add-Padding": "true" },
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (!res.ok) return false;
    return (await res.text()).split("\n").some((l) => {
      const [suffix, count] = l.trim().split(":");
      return suffix === sha.slice(5) && Number(count) > 0;
    });
  } catch {
    return false;
  }
}

export async function checkNewPassword(password: string, email: string): Promise<string | null> {
  return passwordProblem(password, email) ?? ((await isLeaked(password)) ? "Ce mot de passe a déjà fuité sur internet. Choisissez-en un autre." : null);
}
