"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AccountMenu } from "./AccountMenu";
import { Icon, Logo } from "./ui";

const LINKS = [["/pays", "Pays"], ["/#tarifs", "Tarifs"], ["/#faq", "Questions"], ["/support", "Support"]];

export function SiteHeader({ user }: { user: { email: string; name: string | null; isAdmin: boolean } | null }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  return (
    <header className="sticky top-0 z-30 bg-linear-to-b from-white/95 to-[#f4f7fb]/90 shadow-[inset_0_-1px_0_#cfd8e4] backdrop-blur-md">
      <nav aria-label="Principal" className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-4 px-5">
        <Logo className="text-[26px]" />
        <div className="ml-8 hidden items-center gap-8 text-[15px] font-medium text-slate-700 md:flex">
          {LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className="hover:text-brand aria-[current]:text-brand">{label}</Link>)}
        </div>
        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <Link href="/dashboard" className="btn-primary">Mon compte</Link>
              <AccountMenu email={user.email} name={user.name} isAdmin={user.isAdmin} />
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost hidden sm:inline-flex">Connexion</Link>
              <Link href="/register" className="btn-primary">Créer un compte</Link>
            </>
          )}
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls="menu-mobile" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} className="-mr-2 flex size-11 items-center justify-center md:hidden">
            <Icon name={open ? "close" : "menu"} size={24} />
          </button>
        </div>
      </nav>
      {open && (
        <div id="menu-mobile" className="border-t border-line bg-white px-5 py-3 md:hidden">
          {[...LINKS, ...(user ? [] : [["/login", "Connexion"]])].map(([href, label]) => (
            <Link key={href} href={href} onClick={() => setOpen(false)} className="block border-b border-slate-100 py-3.5 text-lg font-medium last:border-0">{label}</Link>
          ))}
        </div>
      )}
    </header>
  );
}
