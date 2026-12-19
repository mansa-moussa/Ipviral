export const PASSWORD_MIN = 10;
const MAX_BYTES = 72; // au-delà, bcrypt ignore la fin du mot de passe

const COMMON = ["motdepasse", "password", "azerty", "qwerty", "ipviral", "123456", "abcdef", "iloveyou", "jetaime", "cameroun", "bienvenue", "admin"];

/** Règles vérifiables sans réseau. Retourne le message à afficher, ou null si tout va bien. */
export function passwordProblem(password: string, email = ""): string | null {
  if (password.length < PASSWORD_MIN) return `Choisissez au moins ${PASSWORD_MIN} caractères.`;
  if (new TextEncoder().encode(password).length > MAX_BYTES) return "Mot de passe trop long (72 caractères au maximum).";
  if (new Set(password).size < 5) return "Ce mot de passe se devine trop facilement : variez les caractères.";
  const flat = password.toLowerCase();
  const local = email.split("@")[0].toLowerCase();
  if (local.length >= 4 && flat.includes(local)) return "Le mot de passe ne doit pas contenir votre adresse email.";
  const rest = COMMON.reduce((s, w) => s.replaceAll(w, ""), flat).replace(/[\d\W_]/g, "");
  if (COMMON.some((w) => flat.includes(w)) && rest.length < 5) return "Ce mot de passe est trop courant. Choisissez-en un autre.";
  return null;
}
