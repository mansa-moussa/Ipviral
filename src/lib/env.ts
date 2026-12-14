/** URL publique du site. Sur Render, RENDER_EXTERNAL_URL est fourni automatiquement. */
export const appUrl = () => (process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/$/, "");

/** Mode démo : paiements et fournisseurs simulés autorisés même en production (bandeau visible). */
export const isDemo = () => process.env.DEMO_MODE === "true";
export const mocksAllowed = () => process.env.NODE_ENV !== "production" || isDemo();

/** Emails promus automatiquement ADMIN (liste séparée par des virgules). */
export const isBootstrapAdmin = (email: string) =>
  (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean).includes(email.toLowerCase());
