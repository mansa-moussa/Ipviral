import Link from "next/link";
import { cancelEmailChangeAction } from "@/app/account-actions";
import { EmailCodeForm, EmailForm, GoogleProof } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { Submit } from "@/components/Submit";
import { Notice } from "@/components/ui";
import { accountFor } from "@/lib/account";
import { emailReady } from "@/lib/email";
import { pendingEmailChange } from "@/lib/security/codes";

export const metadata = { title: "Adresse email" };
const HERE = "/dashboard/compte/email";

export default async function Page() {
  const { user, proof } = await accountFor(HERE);
  const pending = await pendingEmailChange(user.id);
  return (
    <SettingPage title="Adresse email" intro={<>Adresse actuelle : <b className="font-semibold text-fg">{user.email}</b>. Vos IP et vos reçus y sont envoyés.</>}>
      {!user.emailVerifiedAt && emailReady() && <Notice tone="warn">Cette adresse n&apos;est pas encore confirmée. <Link href={`/verification?next=${HERE}`} className="underline">Recevoir un code</Link></Notice>}
      <div className="panel space-y-5">
        {pending ? (
          <>
            <p className="text-[15px] leading-6 text-(--x-soft)">Un code est parti vers <b className="text-fg">{pending}</b>. L&apos;adresse change seulement quand vous l&apos;avez saisi.</p>
            <EmailCodeForm />
            <form action={cancelEmailChangeAction}><Submit className="link inline-flex items-center gap-2 text-[15px]">Annuler le changement</Submit></form>
          </>
        ) : !emailReady() ? (
          <p className="text-[15px] leading-6 text-(--x-soft)">Le changement d&apos;adresse est momentanément indisponible, car nous ne pouvons pas envoyer le code de confirmation. <Link href="/support" className="link">Écrire au support</Link></p>
        ) : proof.google ? <GoogleProof here={HERE} /> : <EmailForm proof={proof} />}
      </div>
    </SettingPage>
  );
}
