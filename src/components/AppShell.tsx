"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useState } from "react";
import { THEME_COOKIE } from "@/lib/theme";
import { AccountMenu } from "./AccountMenu";
import { Icon, Logo, type IconName } from "./ui";

export type NavItem = { href: string; label: string; icon: IconName };
type NavEntry = NavItem | { label: string; icon: IconName; children: { href: string; label: string }[] };

/** Menu client, dans l'ordre du menu IPRoyal : Accueil, Mes commandes, Proxies (groupe), aide, paramètres. */
const CLIENT_NAV: NavEntry[] = [
  { href: "/dashboard", label: "Accueil", icon: "home" },
  { href: "/dashboard/orders", label: "Mes commandes", icon: "orders" },
  { label: "Proxies", icon: "pin", children: [{ href: "/dashboard/proxies", label: "ISP statiques" }] },
  { href: "/dashboard/guide", label: "Guide de démarrage", icon: "info" },
  { href: "/dashboard/compte", label: "Paramètres", icon: "settings" },
];

const ThemeContext = createContext<{ dark: boolean; setDark: (dark: boolean) => void }>({ dark: true, setDark: () => {} });

/** Choix de l'apparence dans les paramètres, relié au bouton de l'en-tête. */
export function ThemeChoice() {
  const { dark, setDark } = useContext(ThemeContext);
  return (
    <div role="group" aria-label="Apparence" className="seg">
      <button type="button" aria-pressed={dark} onClick={() => setDark(true)}>Sombre</button>
      <button type="button" aria-pressed={!dark} onClick={() => setDark(false)}>Clair</button>
    </div>
  );
}

type Props = {
  email: string;
  name?: string | null;
  isAdmin?: boolean;
  dark?: boolean;
  nav?: NavItem[];
  children: React.ReactNode;
};

/**
 * Cadre de l'espace client et de l'admin : menu fixe de 248 px à gauche, barre en haut (mode clair ou sombre, compte),
 * contenu de 1072 px centré. La classe .app porte l'identité noir, métal et bleu (globals.css).
 * La page d'achat n'a pas de menu : un lien Retour à gauche, le logo à droite.
 */
export function AppShell({ email, name = null, isAdmin = false, dark: initialDark = true, nav, children }: Props) {
  const path = usePathname();
  const router = useRouter();
  const [dark, setDarkState] = useState(initialDark);
  const [open, setOpen] = useState(false);
  const [proxiesOpen, setProxiesOpen] = useState(true);

  const setDark = (next: boolean) => {
    setDarkState(next);
    document.cookie = `${THEME_COOKIE}=${next ? "dark" : "light"}; path=/; max-age=31536000; samesite=lax`;
  };
  const isActive = (href: string) => (href === "/dashboard" || href === "/admin" ? path === href : path.startsWith(href));
  const theme = `app shell ${dark ? "dark " : ""}min-h-dvh bg-page text-fg`;
  const moon = (
    <button type="button" onClick={() => setDark(!dark)} aria-label={dark ? "Passer en mode clair" : "Passer en mode sombre"}
      className="inline-flex size-9 items-center justify-center rounded-lg text-fg hover:bg-raised">
      <Icon name={dark ? "sun" : "moon"} size={20} />
    </button>
  );

  if (path === "/dashboard/buy") {
    return (
      <div className={theme}>
        <div className="mx-auto min-h-[calc(100dvh-80px)] max-w-[1112px] px-5 pt-6">
          <div className="flex items-center justify-between gap-4">
            <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/dashboard"))}
              className="inline-flex items-center gap-1 text-base font-medium text-fg hover:text-accent">
              <Icon name="back" size={22} />Retour
            </button>
            <div className="flex items-center gap-3">{moon}<Logo href="/dashboard" className="text-[28px]" /></div>
          </div>
          {children}
        </div>
        <Footer />
      </div>
    );
  }

  const entries: NavEntry[] = nav ?? CLIENT_NAV;
  const item = (href: string, label: string, icon?: IconName) => (
    <Link key={href} href={href} onClick={() => setOpen(false)}
      className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-[15px] transition-colors ${isActive(href) ? "bg-raised font-semibold text-accent" : "text-(--x-soft) hover:bg-raised hover:text-fg"}`}>
      {icon ? <Icon name={icon} size={22} className="shrink-0" /> : <span className="w-[22px] shrink-0" />}
      <span className={isActive(href) ? "glow" : "truncate"}>{label}</span>
    </Link>
  );

  return (
    <ThemeContext.Provider value={{ dark, setDark }}>
    <div className={`${theme} flex`}>
      {open && <button type="button" aria-label="Fermer le menu" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-black/60 lg:hidden" />}
      <aside className={`${open ? "fixed inset-y-0 left-0 z-50 flex" : "hidden"} h-dvh w-[248px] shrink-0 flex-col overflow-y-auto border-r border-line bg-page px-3 pt-2 pb-6 lg:sticky lg:top-0 lg:z-auto lg:flex`}>
        <div className="flex h-[72px] items-center justify-between px-3">
          <Logo href="/dashboard" className="text-[28px]" />
          <button type="button" onClick={() => setOpen(false)} aria-label="Fermer le menu" className="text-muted lg:hidden"><Icon name="close" size={20} /></button>
        </div>
        <nav className="flex flex-col gap-2.5">
          {entries.map((e) =>
            "children" in e ? (
              <div key={e.label} className="flex flex-col gap-2.5">
                <button type="button" onClick={() => setProxiesOpen(!proxiesOpen)} aria-expanded={proxiesOpen}
                  className={`flex h-10 items-center gap-2.5 rounded-xl px-3 text-[15px] transition-colors hover:bg-raised hover:text-fg ${e.children.some((c) => isActive(c.href)) ? "text-accent" : "text-(--x-soft)"}`}>
                  <Icon name={e.icon} size={22} /><span className="flex-1 text-left">{e.label}</span><Icon name={proxiesOpen ? "up" : "down"} size={20} />
                </button>
                {proxiesOpen && e.children.map((c) => item(c.href, c.label))}
              </div>
            ) : (
              item(e.href, e.label, e.icon)
            ),
          )}
        </nav>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 bg-page/85 px-4 backdrop-blur-md sm:px-6">
          <button type="button" onClick={() => setOpen(true)} aria-label="Ouvrir le menu" className="inline-flex size-9 items-center justify-center rounded-lg text-fg hover:bg-raised lg:hidden">
            <Icon name="menu" size={22} />
          </button>
          <span className="lg:hidden"><Logo href="/dashboard" className="text-[24px]" /></span>
          <div className="ml-auto flex items-center gap-2 sm:gap-4">
            {moon}
            <AccountMenu email={email} name={name} isAdmin={isAdmin} full />
          </div>
        </header>
        <main className="w-full flex-1 px-5 pt-6 pb-10 sm:px-8">
          <div className="mx-auto max-w-[1072px]">{children}</div>
        </main>
        <Footer />
      </div>
    </div>
    </ThemeContext.Provider>
  );
}

function Footer() {
  return (
    <footer className="w-full px-5 sm:px-8">
      <div className="mx-auto flex max-w-[1072px] flex-wrap items-center justify-between gap-4 py-6 text-sm text-muted">
      <span>IPviral © {new Date().getFullYear()}</span>
      <span className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href="/support" className="hover:text-fg">Support</Link>
        <Link href="/confidentialite" className="hover:text-fg">Confidentialité</Link>
        <Link href="/cgu" className="hover:text-fg">Conditions d&apos;utilisation</Link>
        <Link href="/remboursement" className="hover:text-fg">Remboursement</Link>
      </span>
      </div>
    </footer>
  );
}
