import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import { after } from "next/server";
import NextTopLoader from "nextjs-toploader";
import { SiteChrome } from "@/components/SiteChrome";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { currentUser } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { maybeRunDailyJobs } from "@/lib/cron";
import { appUrl, isDemo } from "@/lib/env";
import { getSupport } from "@/lib/settings";
import "flag-icons/css/flag-icons.min.css";
import "./globals.css";

const font = Inter_Tight({ subsets: ["latin", "latin-ext"], variable: "--font-tight", display: "swap" });

const description = "IP fixes et dédiées aux États-Unis, en Allemagne, en France, au Royaume-Uni, en Espagne et ailleurs pour vos comptes TikTok et YouTube. Payées en Mobile Money, livrées en 2 minutes.";
export function generateMetadata(): Metadata {
  return {
    metadataBase: new URL(appUrl()),
    title: { default: `${BRAND}, le proxy des créateurs de contenu`, template: `%s | ${BRAND}` },
    description,
    openGraph: { type: "website", locale: "fr_FR", siteName: BRAND, title: `${BRAND}, le proxy des créateurs de contenu`, description },
    twitter: { card: "summary_large_image" },
  };
}
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, support] = await Promise.all([currentUser(), getSupport()]);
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
          header={<SiteHeader user={user && { email: user.email, name: user.name, isAdmin: user.role === "ADMIN" }} />}
          footer={<SiteFooter support={support} />}
        >
          {children}
        </SiteChrome>
      </body>
    </html>
  );
}
