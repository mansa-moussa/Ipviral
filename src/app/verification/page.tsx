import Link from "next/link";
import { redirect } from "next/navigation";
import { VerifyForm } from "@/components/AuthForm";
import { AuthShell, AuthTitle } from "@/components/AuthShell";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { mustVerifyEmail, sendCode } from "@/lib/security/codes";
import { safeNext } from "@/lib/security/next";

export const metadata = { title: "Confirmer votre email" };

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  const user = await requireUser(`/verification?next=${encodeURIComponent(next)}`);
  if (user.emailVerifiedAt) redirect(next);
  // Compte ancien qui arrive ici au moment de payer : aucun code n'est encore parti.
  const pending = await db.authCode.findFirst({ where: { userId: user.id, kind: "VERIFY_EMAIL", expiresAt: { gt: new Date() } } });
  if (!pending) await sendCode(user.id, "VERIFY_EMAIL", user.email);
  const required = await mustVerifyEmail(user);
  if (!required) redirect(next); // envoi en panne : on ne bloque pas le client
  return (
    <AuthShell>
      <AuthTitle title="Confirmez votre email">Nous avons envoyé un code à <b className="font-semibold text-ink">{user.email}</b>. Vos IP seront livrées à cette adresse.</AuthTitle>
      <VerifyForm next={next} />
      <p className="mt-6 text-center text-sm leading-6 text-slate-600">
        Adresse incorrecte ? <Link href="/dashboard/compte/email" className="link">Changer d&apos;email</Link><br />
        {!next.startsWith("/dashboard/buy") && <Link href={next} className="link">Plus tard</Link>}
      </p>
    </AuthShell>
  );
}
