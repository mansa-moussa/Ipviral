import Link from "next/link";
import { ForgotForm } from "@/components/AuthForm";
import { AuthShell, AuthTitle } from "@/components/AuthShell";
import { emailReady } from "@/lib/email";

export const metadata = { title: "Mot de passe oublié" };

export default function Page() {
  return (
    <AuthShell>
      {emailReady() ? (
        <>
          <AuthTitle title="Mot de passe oublié">Indiquez l&apos;email de votre compte. Nous vous envoyons un lien pour choisir un nouveau mot de passe.</AuthTitle>
          <ForgotForm />
        </>
      ) : (
        <>
          <AuthTitle title="Mot de passe oublié">L&apos;envoi d&apos;emails est momentanément indisponible. Écrivez au support depuis l&apos;adresse de votre compte, nous vous aidons à retrouver l&apos;accès.</AuthTitle>
          <Link href="/support" className="btn-primary mt-7 h-12 w-full text-base">Écrire au support</Link>
        </>
      )}
      <p className="mt-6 text-center text-sm text-slate-600"><Link href="/login" className="link">Revenir à la connexion</Link></p>
    </AuthShell>
  );
}
