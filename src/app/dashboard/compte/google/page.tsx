import Link from "next/link";
import { GoogleProof, LinkGoogleForm, UnlinkGoogleForm } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { accountFor } from "@/lib/account";
import { googleEnabled } from "@/lib/google";

export const metadata = { title: "Connexion avec Google" };
const HERE = "/dashboard/compte/google";

export default async function Page() {
  const { user, proof } = await accountFor(HERE);
  return (
    <SettingPage title="Connexion avec Google" intro="Ouvrez votre compte IPviral sans saisir de mot de passe.">
      <div className="panel space-y-5 text-[15px] leading-6 text-(--x-soft)">
        {!user.googleId ? (
          googleEnabled() ? <LinkGoogleForm proof={proof} /> : <p>La connexion avec Google n&apos;est pas disponible pour le moment.</p>
        ) : !user.passwordHash ? (
          <p>Google est votre seul moyen de connexion. <Link href="/dashboard/compte/mot-de-passe" className="link">Créez un mot de passe</Link> avant de le dissocier.</p>
        ) : proof.google ? <GoogleProof here={HERE} /> : <UnlinkGoogleForm proof={proof} />}
      </div>
    </SettingPage>
  );
}
