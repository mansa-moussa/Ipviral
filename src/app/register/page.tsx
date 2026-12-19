import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { currentUser } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/security/next";

export const metadata = { title: "Créer un compte" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await currentUser()) redirect(safeNext(next));
  return <AuthShell><AuthForm mode="register" next={next} google={googleEnabled()} /></AuthShell>;
}
