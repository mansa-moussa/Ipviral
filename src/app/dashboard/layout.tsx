import { cookies } from "next/headers";
import { AppShell } from "@/components/AppShell";
import { currentUser } from "@/lib/auth";
import { isDark, THEME_COOKIE } from "@/lib/theme";

// Chaque page appelle requireUser() avec sa propre URL de retour ; ici on n'affiche que le cadre.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return <>{children}</>;
  const dark = isDark((await cookies()).get(THEME_COOKIE)?.value);
  return <AppShell email={user.email} name={user.name ?? null} isAdmin={user.role === "ADMIN"} dark={dark}>{children}</AppShell>;
}
