import { GoogleProof, TotpManage, TotpSetup } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { accountFor } from "@/lib/account";
import { db } from "@/lib/db";

export const metadata = { title: "Double authentification" };
const HERE = "/dashboard/compte/double-authentification";

export default async function Page() {
  const { user, proof } = await accountFor(HERE);
  const left = user.totpEnabledAt ? await db.recoveryCode.count({ where: { userId: user.id, usedAt: null } }) : 0;
  return (
    <SettingPage title="Double authentification" intro="Même avec votre mot de passe, personne n'entre sans le code affiché sur votre téléphone.">
      {/* La clé évite de perdre l'écran des codes de secours quand la page se met à jour après l'activation. */}
      <div className="panel">{proof.google ? <GoogleProof here={HERE} /> : <TotpPanel active={!!user.totpEnabledAt} left={left} proof={proof} />}</div>
    </SettingPage>
  );
}

function TotpPanel({ active, left, proof }: { active: boolean; left: number; proof: Parameters<typeof TotpSetup>[0]["proof"] }) {
  return active ? <TotpManage proof={proof} left={left} /> : <TotpSetup proof={proof} />;
}
