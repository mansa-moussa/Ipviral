import { ThemeChoice } from "@/components/AppShell";
import { SettingGroup, SettingRow } from "@/components/Settings";
import { Notice } from "@/components/ui";
import { accountFor } from "@/lib/account";
import { db } from "@/lib/db";
import { googleEnabled } from "@/lib/google";
import { plural } from "@/lib/text";
import { worldName } from "@/lib/world";

export const metadata = { title: "Paramètres" };

const DONE: Record<string, string> = {
  profil: "Profil enregistré.",
  email: "Nouvelle adresse confirmée. Vos autres appareils ont été déconnectés.",
  "mot-de-passe": "Mot de passe enregistré. Vos autres appareils ont été déconnectés.",
  "2fa-off": "Double authentification désactivée.",
  google: "Compte Google associé.",
  "google-off": "Compte Google dissocié.",
};

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const { user } = await accountFor("/dashboard/compte");
  const devices = await db.session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } });
  const day = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  const at = "/dashboard/compte";

  return (
    <div className="max-w-3xl space-y-9">
      <div>
        <h1 className="page-title">Paramètres</h1>
        <p className="mt-2 text-[15px] text-muted">Compte créé le {day(user.createdAt)}</p>
      </div>
      {DONE[sp.ok ?? ""] && <Notice tone="ok">{DONE[sp.ok!]}</Notice>}
      {sp.error && <Notice tone="error">{sp.error.slice(0, 160)}</Notice>}

      <SettingGroup title="Compte">
        <SettingRow icon="user" title="Profil" value={[user.name || "Nom non renseigné", user.country && worldName(user.country)].filter(Boolean).join(", ")} href={`${at}/profil`} />
        <SettingRow icon="mail" title="Email" value={user.email} href={`${at}/email`}
          badge={user.emailVerifiedAt ? <span className="chip tone-ok">Confirmé</span> : <span className="chip tone-warn">À confirmer</span>} />
        <SettingRow icon="lock" title="Mot de passe" value={user.passwordHash ? (user.passwordChangedAt ? `Changé le ${day(user.passwordChangedAt)}` : "Défini") : "Vous vous connectez avec Google"} href={`${at}/mot-de-passe`} action={user.passwordHash ? "Modifier" : "Créer"} />
        {(googleEnabled() || user.googleId) && (
          <SettingRow icon="key" title="Connexion avec Google" value={user.googleId ? "Un compte Google peut ouvrir ce compte" : "Aucun compte Google associé"} href={`${at}/google`} action={user.googleId ? "Gérer" : "Associer"} />
        )}
      </SettingGroup>

      <SettingGroup title="Sécurité">
        <SettingRow icon="shield" title="Double authentification" value={user.totpEnabledAt ? `Active depuis le ${day(user.totpEnabledAt)}` : "Un code de votre téléphone en plus du mot de passe"}
          badge={user.totpEnabledAt ? <span className="chip tone-ok">Active</span> : <span className="chip tone-off">Inactive</span>} href={`${at}/double-authentification`} action={user.totpEnabledAt ? "Gérer" : "Activer"} />
        <SettingRow icon="laptop" title="Appareils et activité" value={`${plural(devices, "appareil connecté", "appareils connectés")}, historique des connexions`} href={`${at}/appareils`} action="Voir" />
      </SettingGroup>

      <SettingGroup title="Préférences">
        <SettingRow icon="bell" title="Notifications" value="Emails de rappel et de sécurité" href={`${at}/notifications`} />
        <SettingRow icon="moon" title="Apparence" value="Pour cet appareil"><ThemeChoice /></SettingRow>
      </SettingGroup>

      <SettingGroup title="Vos données">
        <SettingRow icon="trash" title="Supprimer le compte" value="Efface vos données personnelles et coupe vos IP" href={`${at}/supprimer`} action="Supprimer" />
      </SettingGroup>
    </div>
  );
}
