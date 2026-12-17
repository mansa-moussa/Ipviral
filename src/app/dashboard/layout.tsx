import { AppShell } from "@/components/AppShell";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

// Chaque page appelle requireUser() avec sa propre URL de retour ; ici on n'affiche que le cadre.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  if (!user) return <>{children}</>;
  const activeIps = await db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } });
  return <AppShell email={user.email} activeIps={activeIps}>{children}</AppShell>;
}
