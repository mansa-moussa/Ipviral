/**
 * Destination après connexion : uniquement une page de notre site.
 * Les formes piégées (« //site », « /\site », caractères de contrôle) retombent sur l'espace client.
 */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 500) return fallback;
  if (/[\\\u0000-\u001f]/.test(value)) return fallback;
  try {
    const base = "https://site.invalid";
    const url = new URL(value, base);
    if (url.origin !== base || url.pathname.startsWith("//") || url.pathname.startsWith("/api/")) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
