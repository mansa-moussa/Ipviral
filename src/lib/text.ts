/** Texte comparable pour une recherche : sans accents, sans majuscules, tirets et apostrophes lus comme des espaces. */
export const fold = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[-'’.]/g, " ").replace(/\s+/g, " ").trim();

/** 0 = le mot commence par la recherche, 1 = un des mots commence par elle, 2 = contenu ailleurs, -1 = absent. */
export function matchRank(haystack: string, needle: string): number {
  if (!needle) return 0;
  const h = fold(haystack);
  if (h.startsWith(needle)) return 0;
  if (h.includes(` ${needle}`)) return 1;
  return h.includes(needle) ? 2 : -1;
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
