"use client";

import { usePathname } from "next/navigation";

const AUTH = ["/login", "/register", "/mot-de-passe-oublie", "/nouveau-mot-de-passe", "/verification"];

/** En-tête et pied du site public. L'espace client et l'admin ont leur propre cadre ; les pages de connexion n'ont pas de pied. */
export function SiteChrome({ header, footer, children }: { header: React.ReactNode; footer: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const app = path.startsWith("/dashboard") || path.startsWith("/admin");
  const auth = AUTH.some((p) => path.startsWith(p));
  if (app) return <main className="flex-1">{children}</main>;
  return (
    <div className="app flex flex-1 flex-col bg-white">
      {header}
      <main className="flex-1">{children}</main>
      {!auth && footer}
    </div>
  );
}
