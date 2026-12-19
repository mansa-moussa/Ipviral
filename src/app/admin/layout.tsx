import { cookies } from "next/headers";
import { AppShell, type NavItem } from "@/components/AppShell";
import { requireAdmin } from "@/lib/auth";
import { isDark, THEME_COOKIE } from "@/lib/theme";

export const metadata = { title: "Administration", robots: { index: false } };

const NAV: NavItem[] = [
  { href: "/admin", label: "Aperçu", icon: "home" },
  { href: "/admin/commandes", label: "Commandes", icon: "orders" },
  { href: "/admin/ip", label: "IP des clients", icon: "server" },
  { href: "/admin/clients", label: "Clients", icon: "user" },
  { href: "/admin/messages", label: "Messages", icon: "chat" },
  { href: "/admin/prix", label: "Prix de vente", icon: "bolt" },
  { href: "/admin/fournisseurs", label: "Fournisseurs", icon: "refresh" },
  { href: "/admin/reglages", label: "Réglages du site", icon: "settings" },
];

// Chaque page refait sa propre vérification : le cadre seul ne protège pas une page.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return <AppShell email={me.email} name={me.name ?? null} isAdmin dark={isDark((await cookies()).get(THEME_COOKIE)?.value)} nav={NAV}>{children}</AppShell>;
}
