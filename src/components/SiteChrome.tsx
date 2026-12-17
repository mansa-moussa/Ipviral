"use client";

import { usePathname } from "next/navigation";

/** En-tête et pied du site public, masqués dans l'espace client et l'admin qui ont leur propre cadre (copie d'IPRoyal). */
export function SiteChrome({ header, footer, children }: { header: React.ReactNode; footer: React.ReactNode; children: React.ReactNode }) {
  const path = usePathname();
  const app = path.startsWith("/dashboard") || path.startsWith("/admin");
  return (
    <>
      {!app && header}
      <main className="flex-1">{children}</main>
      {!app && footer}
    </>
  );
}
