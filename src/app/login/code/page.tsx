import Link from "next/link";
import { redirect } from "next/navigation";
import { MfaForm } from "@/components/AuthForm";
import { AuthShell, AuthTitle } from "@/components/AuthShell";
import { pendingMfa } from "@/lib/auth";

export const metadata = { title: "Double authentification" };

export default async function Page() {
  if (!(await pendingMfa())) redirect("/login");
  return (
    <AuthShell>
      <AuthTitle title="Double authentification">Ouvrez votre application d&apos;authentification et recopiez le code affiché pour IPviral.</AuthTitle>
      <MfaForm />
      <p className="mt-6 text-center text-sm text-slate-600"><Link href="/login" className="link">Revenir à la connexion</Link></p>
    </AuthShell>
  );
}
