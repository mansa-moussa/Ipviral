import { AppShell } from "@/components/AppShell";
import { currentUser } from "@/lib/auth";

// Chaque page appelle requireUser() avec sa propre URL de retour ; ici on n'affiche que le cadre.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return <>{children}</>;
  return <AppShell email={user.email}>{children}</AppShell>;
}
