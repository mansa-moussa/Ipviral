import { SupportForm } from "@/components/SupportForm";
import { whatsappUrl } from "@/components/SiteFooter";
import { Icon } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { getSupport } from "@/lib/settings";

export const metadata = { title: "Support", description: "Une question sur une commande, un paiement ou une IP ? Écrivez-nous en français." };

export default async function SupportPage() {
  const [user, support] = await Promise.all([currentUser(), getSupport()]);
  return (
    <div className="brushed"><div className="mx-auto grid max-w-[1100px] items-start gap-x-20 gap-y-12 px-5 pt-14 pb-24 lg:grid-cols-[1fr_480px]">
      <div>
        <h1 className="big-title">Support</h1>
        <p className="mt-4 max-w-[440px] text-[17px] leading-7 text-slate-600">Une question sur une commande, un paiement ou une IP ? Écrivez-nous en français, nous vous répondons par email.</p>
        {(support.whatsapp || support.email) && (
          <ul className="mt-8 space-y-4 text-[17px]">
            {support.whatsapp && <li><a href={whatsappUrl(support.whatsapp)} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-3 font-semibold"><Icon name="chat" size={24} />WhatsApp {support.whatsapp}</a></li>}
            {support.email && <li><a href={`mailto:${support.email}`} className="link inline-flex items-center gap-3 font-semibold break-all"><Icon name="mail" size={24} />{support.email}</a></li>}
          </ul>
        )}
        <h2 className="mt-10 text-lg font-semibold">Pour aller plus vite</h2>
        <ul className="mt-3 space-y-2.5 text-base leading-7 text-slate-700">
          <li className="flex gap-3"><Icon name="check" size={22} className="mt-0.5 shrink-0 text-brand" />Indiquez le numéro de la commande, par exemple #A1B2C3.</li>
          <li className="flex gap-3"><Icon name="check" size={22} className="mt-0.5 shrink-0 text-brand" />Pour une IP bloquée, précisez la plateforme.</li>
          <li className="flex gap-3"><Icon name="check" size={22} className="mt-0.5 shrink-0 text-brand" />Ne nous envoyez jamais votre mot de passe.</li>
        </ul>
      </div>
      <SupportForm email={user?.email ?? ""} />
    </div></div>
  );
}
