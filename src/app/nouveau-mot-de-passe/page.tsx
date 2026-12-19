import Link from "next/link";
import { ResetForm } from "@/components/AuthForm";
import { AuthShell, AuthTitle } from "@/components/AuthShell";
import { findReset } from "@/lib/security/codes";

// Le lien contient un secret : il ne doit ni être indexé, ni partir vers un autre site.
export const metadata = { title: "Nouveau mot de passe", robots: { index: false }, referrer: "no-referrer" as const };

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const row = typeof token === "string" && token.length < 100 ? await findReset(token) : null;
  return (
    <AuthShell>
      {row && !row.user.deletedAt ? (
        <>
          <AuthTitle title="Nouveau mot de passe">Pour le compte {row.email}. Tous vos appareils seront déconnectés.</AuthTitle>
          <ResetForm token={token!} email={row.email} />
        </>
      ) : (
        <>
          <AuthTitle title="Ce lien ne marche plus">Il a expiré ou a déjà servi. Un lien est valable 30 minutes et une seule fois.</AuthTitle>
          <Link href="/mot-de-passe-oublie" className="btn-primary mt-7 h-12 w-full text-base">Demander un nouveau lien</Link>
        </>
      )}
    </AuthShell>
  );
}
