import { NextResponse, type NextRequest } from "next/server";

/**
 * Politique de contenu : seuls nos propres scripts, marqués d'un jeton unique par requête, s'exécutent.
 * Un script injecté dans une page (faille XSS) est bloqué par le navigateur.
 */
export function middleware(req: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    // Sans JavaScript, le bouton Payer redirige vers la page de paiement de Moneroo.
    "form-action 'self' https://*.moneroo.io",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("content-security-policy", csp);
  return res;
}

export const config = { matcher: ["/((?!api|_next/static|_next/image|payments|preuves|favicon.ico|icon.svg|robots.txt|sitemap.xml).*)"] };
