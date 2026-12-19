import { DeleteForm, GoogleProof } from "@/components/AccountForms";
import { SettingPage } from "@/components/Settings";
import { Notice } from "@/components/ui";
import { accountFor } from "@/lib/account";
import { db } from "@/lib/db";
import { plural } from "@/lib/text";

export const metadata = { title: "Supprimer le compte" };
const HERE = "/dashboard/compte/supprimer";

export default async function Page() {
  const { user, proof } = await accountFor(HERE);
  const active = await db.proxy.count({ where: { userId: user.id, status: "ACTIVE" } });
  return (
    <SettingPage title="Supprimer le compte" intro="Cette action est immédiate et ne peut pas être annulée.">
      {active > 0 && <Notice tone="warn">Vous avez {plural(active, "IP active", "IP actives")}. Elles seront coupées, sans remboursement.</Notice>}
      <div className="panel space-y-5">
        <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-6 text-(--x-soft)">
          <li>Votre nom, votre email, votre pays et votre historique de connexion sont effacés.</li>
          <li>Vos commandes restent dans notre comptabilité, sans votre nom ni votre email.</li>
        </ul>
        {proof.google ? <GoogleProof here={HERE} /> : <DeleteForm proof={proof} />}
      </div>
    </SettingPage>
  );
}
