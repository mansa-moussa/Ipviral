import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import Link from "next/link";
import { after } from "next/server";
import { logoutAction } from "./actions";
import { Logo } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maybeRunDailyJobs } from "@/lib/cron";
import { isDemo } from "@/lib/env";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: `${BRAND} | Le proxy des créateurs de contenu`,
  description: "IP fixes ISP en Allemagne, France, Royaume-Uni, États-Unis, Espagne et 40 autres pays pour vos comptes TikTok et YouTube. Payées en Mobile Money, livrées en 2 minutes.",
};
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  after(() => maybeRunDailyJobs().catch((e) => console.error(e)));
  return (
    <html lang="fr" className={inter.variable}>
      <body className="flex min-h-dvh flex-col">
        {isDemo() && (
          <div className="bg-ink px-4 py-1.5 text-center text-xs font-medium text-white">
            Mode démo : paiements et proxies simulés, aucun débit réel.
          </div>
        )}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md backdrop-saturate-150">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
            <Logo />
            {!user && (
              <div className="hidden items-center gap-8 text-sm text-slate-600 md:flex">
                <Link href="/#pays" className="hover:text-ink">Pays</Link>
                <Link href="/#tarifs" className="hover:text-ink">Tarifs</Link>
                <Link href="/#comparatif" className="hover:text-ink">Comparatif</Link>
                <Link href="/#faq" className="hover:text-ink">FAQ</Link>
              </div>
            )}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {user ? (
                <>
                  {user.role === "ADMIN" && <Link href="/admin" className="btn-ghost btn-sm px-2.5 sm:px-3.5">Admin</Link>}
                  <Link href="/dashboard" className="btn-ghost btn-sm">Mon espace</Link>
                  <form action={logoutAction}><button className="btn-sm btn px-2 text-slate-500 hover:text-ink" aria-label="Déconnexion"><span className="hidden sm:inline">Déconnexion</span><span className="sm:hidden">Quitter</span></button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-ghost btn-sm hidden sm:inline-flex">Connexion</Link>
                  <Link href="/dashboard/buy" className="btn-primary btn-sm">Commencer</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-200">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-10 text-sm text-slate-500">
            <Logo className="text-lg" />
            <div className="flex gap-6">
              <Link href="/pays" className="hover:text-ink">Pays</Link>
              <Link href="/cgu" className="hover:text-ink">CGU</Link>
              <Link href="/remboursement" className="hover:text-ink">Remboursement</Link>
            </div>
            <span>© {new Date().getFullYear()} {BRAND}</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
