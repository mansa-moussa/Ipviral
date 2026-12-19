import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { AuthShell } from "@/components/AuthShell";
import { currentUser } from "@/lib/auth";
import { googleEnabled } from "@/lib/google";
import { safeNext } from "@/lib/security/next";

export const metadata = { title: "Connexion" };

const DONE: Record<string, string> = {
  "mot-de-passe": "Mot de passe enregistré. Connectez-vous avec le nouveau.",
  supprime: "Votre compte est supprimé. Vos données personnelles ont été effacées.",
};

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; ok?: string }> }) {
  const sp = await searchParams;
  if (await currentUser()) redirect(safeNext(sp.next));
  return <AuthShell><AuthForm mode="login" next={sp.next} error={sp.error?.slice(0, 160)} ok={DONE[sp.ok ?? ""]} google={googleEnabled()} /></AuthShell>;
}
