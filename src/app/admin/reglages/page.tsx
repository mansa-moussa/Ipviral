import { adminSupportAction, adminTestEmailAction } from "@/app/actions";
import { Pill, Section } from "@/components/AdminUi";
import { SubmitForm } from "@/components/SubmitForm";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { lastEmailFailure } from "@/lib/email";
import { isDemo } from "@/lib/env";
import { googleEnabled, googleRedirectUri } from "@/lib/google";
import { getSupport } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SiteSettings() {
  const me = await requireAdmin();
  const [support, failure] = await Promise.all([getSupport(), lastEmailFailure()]);
  const mail = process.env.BREVO_API_KEY ? "Brevo" : process.env.RESEND_API_KEY ? "Resend" : null;
  const services: [string, boolean, string][] = [
    ["Envoi d'emails", !!mail && !failure, !mail ? "Ajoutez RESEND_API_KEY et EMAIL_FROM dans Render, partie Environment." : failure ? `${mail} a refusé le dernier envoi le ${new Date(failure.at).toLocaleString("fr-FR")} : ${failure.message}` : `${mail}, expéditeur ${process.env.EMAIL_FROM || "non renseigné (EMAIL_FROM)"}`],
    ["Connexion avec Google", googleEnabled(), googleEnabled() ? "Active" : `Ajoutez GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET dans Render. Adresse de redirection à déclarer chez Google : ${googleRedirectUri()}`],
    ["Paiement", process.env.PAYMENT_PROVIDER === "moneroo" && !isDemo(), isDemo() ? "Mode démo : les paiements sont simulés (DEMO_MODE)." : process.env.PAYMENT_PROVIDER === "moneroo" ? "Moneroo" : "Guichet de test (PAYMENT_PROVIDER)"],
  ];
  return (
    <div className="space-y-8">
      <PageTitle title="Réglages du site" />
      <Section title="Contact du support">
        <p className="text-[15px] text-muted">Affiché dans le pied du site et sur la page Support. Laissez vide ce que vous ne voulez pas montrer.</p>
        <SubmitForm action={adminSupportAction} submit="Enregistrer" submitClassName="btn-primary" className="space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className="label" htmlFor="whatsapp">Numéro WhatsApp, avec l&apos;indicatif</label><input id="whatsapp" name="whatsapp" type="tel" defaultValue={support.whatsapp} maxLength={24} placeholder="+237 6 00 00 00 00" className="input" /></div>
            <div><label className="label" htmlFor="email">Email du support</label><input id="email" name="email" type="email" defaultValue={support.email} maxLength={254} className="input" /></div>
          </div>
        </SubmitForm>
      </Section>
      <Section title="Services branchés">
        <ul className="divide-y divide-line">
          {services.map(([name, ok, detail]) => (
            <li key={name} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-4 first:pt-0">
              <span className="min-w-0 flex-1"><b className="font-semibold">{name}</b><br /><span className="text-[15px] leading-6 break-words text-muted">{detail}</span></span>
              <Pill tone={ok ? "ok" : "warn"}>{ok ? "Actif" : "À configurer"}</Pill>
            </li>
          ))}
        </ul>
        {mail && <SubmitForm action={adminTestEmailAction} submit={`Envoyer un email de test à ${me.email}`} submitClassName="btn-outline" />}
      </Section>
    </div>
  );
}
