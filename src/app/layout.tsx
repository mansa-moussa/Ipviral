import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import Link from "next/link";
import { after } from "next/server";
import NextTopLoader from "nextjs-toploader";
import { AccountMenu } from "@/components/AccountMenu";
import { SiteChrome } from "@/components/SiteChrome";
import { Logo } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maybeRunDailyJobs } from "@/lib/cron";
import { isDemo } from "@/lib/env";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

// Police du tableau de bord IPRoyal.
const font = Be_Vietnam_Pro({ subsets: ["latin", "latin-ext"], weight: ["400", "500", "600", "700", "800"], variable: "--font-bvp", display: "swap" });

export const metadata: Metadata = {
  title: `${BRAND} | Le proxy des créateurs de contenu`,
  description: "IP fixes ISP en Allemagne, France, Royaume-Uni, États-Unis, Espagne et 40 autres pays pour vos comptes TikTok et YouTube. Payées en Mobile Money, livrées en 2 minutes.",
};
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  after(() => maybeRunDailyJobs().catch((e) => console.error(e)));
  return (
    <html lang="fr" className={font.variable}>
      <body className="flex min-h-dvh flex-col">
        <NextTopLoader color="#0A55FF" height={3} showSpinner={false} shadow={false} />
        {isDemo() && (
          <div className="bg-ink px-4 py-1.5 text-center text-xs font-medium text-white">
            Mode démo : paiements et proxies simulés, aucun débit réel.
          </div>
        )}
        <SiteChrome
          header={
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur-md backdrop-saturate-150">
          <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-5">
            <Logo href={user ? "/dashboard" : "/"} />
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
                  <Link href="/dashboard/buy" className="btn-primary btn-sm hidden sm:inline-flex">Acheter</Link>
                  <AccountMenu email={user.email} name={user.name ?? null} isAdmin={user.role === "ADMIN"} />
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
          }
          footer={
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
          }
        >
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
