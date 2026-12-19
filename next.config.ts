import type { NextConfig } from "next";

// La politique de contenu (CSP) change à chaque requête : elle est posée dans src/middleware.ts.
const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers },
    // Pages personnelles : jamais gardées par un cache intermédiaire ni par le bouton Retour après déconnexion.
    ...["/dashboard/:path*", "/admin/:path*", "/nouveau-mot-de-passe", "/verification"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "private, no-store" }] })),
    { source: "/nouveau-mot-de-passe", headers: [{ key: "Referrer-Policy", value: "no-referrer" }] },
  ],
};

export default nextConfig;
