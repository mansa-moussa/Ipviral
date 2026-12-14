import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { logoutAction } from "./actions";
import { currentUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maybeRunDailyJobs } from "@/lib/cron";
import { isDemo } from "@/lib/env";
import { after } from "next/server";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND} — IP dédiées pour créateurs TikTok & YouTube, payables en Mobile Money`,
  description: "Proxies ISP résidentiels dédiés (USA, France, UK, Canada, Allemagne, ville au choix) pour créateurs et agences. Livrés en 2 minutes, payés en Mobile Money. Remplacement gratuit 24h.",
};
export const viewport: Viewport = { themeColor: "#020617", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  after(() => maybeRunDailyJobs().catch((e) => console.error(e)));
  return (
    <html lang="fr">
      <body className="min-h-dvh flex flex-col">
        {isDemo() && (
          <div className="bg-amber-400 px-4 py-1.5 text-center text-xs font-semibold text-slate-950">
            Mode démo : paiements et proxies simulés, aucun débit réel.
          </div>
        )}
        <header className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950/80 backdrop-blur">
          <nav className="mx-auto flex max-w-6xl items-center justify-between gap-2 whitespace-nowrap px-4 py-3">
            <Link href="/" className="shrink-0 text-lg font-bold">
              <span className="text-emerald-400">●</span> {BRAND}
            </Link>
            <div className="flex items-center gap-1 text-sm sm:gap-2">
              {user ? (
                <>
                  {user.role === "ADMIN" && <Link href="/admin" className="btn-ghost">Admin</Link>}
                  <Link href="/dashboard" className="btn-ghost">Mon espace</Link>
                  <form action={logoutAction}><button className="btn px-2 text-slate-400 hover:text-white" aria-label="Déconnexion">Sortir</button></form>
                </>
              ) : (
                <>
                  <Link href="/login" className="btn text-slate-300">Connexion</Link>
                  <Link href="/#tarifs" className="btn-primary">Acheter</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-slate-800 py-8 text-center text-xs text-slate-500">
          <div className="flex flex-wrap justify-center gap-4">
            <Link href="/cgu">CGU</Link>
            <Link href="/remboursement">Politique de remboursement</Link>
          </div>
          <p className="mt-3">© {new Date().getFullYear()} {BRAND}. Usage illégal interdit — coupure immédiate sans remboursement.</p>
        </footer>
      </body>
    </html>
  );
}
