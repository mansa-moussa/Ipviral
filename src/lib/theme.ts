/** Apparence de l'espace client et de l'admin : sombre par défaut, clair seulement si le client l'a choisi. */
export const THEME_COOKIE = "apparence";
export const isDark = (value?: string) => value !== "light";
