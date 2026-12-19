import { GoogleProof, PasswordForm } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { accountFor } from "@/lib/account";

export const metadata = { title: "Mot de passe" };
const HERE = "/dashboard/compte/mot-de-passe";

export default async function Page() {
  const { user, proof } = await accountFor(HERE);
  return (
    <SettingPage title={user.passwordHash ? "Mot de passe" : "Créer un mot de passe"} intro="Vos autres appareils seront déconnectés et un email vous préviendra.">
      <div className="panel">{proof.google ? <GoogleProof here={HERE} /> : <PasswordForm email={user.email} proof={proof} />}</div>
    </SettingPage>
  );
}
