import { updateEmailAction, updatePasswordAction, updateProfileAction } from "@/app/actions";
import { SubmitForm } from "@/components/SubmitForm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const metadata = { title: "Paramètres du compte | IPviral" };

export default async function AccountPage() {
  const u = await requireUser("/dashboard/compte");
  const full = await db.user.findUniqueOrThrow({ where: { id: u.id }, select: { email: true, name: true, passwordHash: true, googleId: true, createdAt: true } });
  const hasPassword = !!full.passwordHash;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">Paramètres du compte</h1>

      <Block title="Profil">
        <SubmitForm action={updateProfileAction} submit="Enregistrer" className="space-y-4" submitClassName="btn-primary">
          <Field label="Nom affiché"><input name="name" defaultValue={full.name ?? ""} maxLength={60} className="input" placeholder="Votre nom ou pseudo" /></Field>
        </SubmitForm>
      </Block>

      <Block title="Adresse email">
        <SubmitForm action={updateEmailAction} submit="Changer l'adresse" className="space-y-4" submitClassName="btn-primary">
          <Field label="Nouvelle adresse"><input name="email" type="email" required defaultValue={full.email} className="input" /></Field>
          {hasPassword && <Field label="Mot de passe actuel"><input name="password" type="password" required autoComplete="current-password" className="input" /></Field>}
        </SubmitForm>
      </Block>

      <Block title={hasPassword ? "Mot de passe" : "Créer un mot de passe"}>
        <SubmitForm action={updatePasswordAction} submit={hasPassword ? "Changer le mot de passe" : "Créer le mot de passe"} className="space-y-4" submitClassName="btn-primary">
          {hasPassword && <Field label="Mot de passe actuel"><input name="current" type="password" required autoComplete="current-password" className="input" /></Field>}
          <Field label="Nouveau mot de passe"><input name="next" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
          <Field label="Confirmer"><input name="confirm" type="password" required minLength={8} autoComplete="new-password" className="input" /></Field>
        </SubmitForm>
      </Block>

      <p className="text-xs text-slate-500">
        Compte créé le {full.createdAt.toLocaleDateString("fr-FR")}{full.googleId ? " · connexion Google activée" : ""}.
      </p>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white">
      <h2 className="border-b border-slate-100 px-6 py-4 font-semibold">{title}</h2>
      <div className="p-6">{children}</div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block"><span className="label">{label}</span>{children}</label>;
}
