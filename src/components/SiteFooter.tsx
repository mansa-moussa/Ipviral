import Link from "next/link";
import { BRAND } from "@/lib/brand";
import type { Support } from "@/lib/settings";
import { Logo } from "./ui";

export const whatsappUrl = (number: string) => `https://wa.me/${number.replace(/\D/g, "")}`;

export function SiteFooter({ support }: { support: Support }) {
  const cols: [string, [string, string][]][] = [
    ["Proxies", [["/pays", "Pays et villes"], ["/#tarifs", "Tarifs"], ["/dashboard/buy", "Commander"], ["/dashboard/guide", "Guide de démarrage"]]],
    ["Compte", [["/login", "Connexion"], ["/register", "Créer un compte"], ["/mot-de-passe-oublie", "Mot de passe oublié"]]],
    ["Aide", [["/support", "Support"], ["/#faq", "Questions fréquentes"], ["/remboursement", "Remboursement"]]],
    ["Légal", [["/cgu", "Conditions d'utilisation"], ["/confidentialite", "Confidentialité"]]],
  ];
  return (
    <footer className="brushed">
      <hr className="seam" />
      <div className="mx-auto grid max-w-[1200px] grid-cols-2 gap-x-8 gap-y-10 px-5 pt-14 pb-10 text-[15px] md:grid-cols-[1.6fr_repeat(4,1fr)]">
        <div className="col-span-2 md:col-span-1">
          <Logo className="text-[26px]" />
          <p className="mt-4 max-w-[260px] leading-6 text-slate-600">Le proxy des créateurs de contenu.</p>
          {support.whatsapp && <a href={whatsappUrl(support.whatsapp)} target="_blank" rel="noopener noreferrer" className="link mt-3 block">WhatsApp {support.whatsapp}</a>}
          {support.email && <a href={`mailto:${support.email}`} className="link mt-1 block break-all">{support.email}</a>}
        </div>
        {cols.map(([title, links]) => (
          <nav key={title} aria-label={title}>
            <h2 className="font-semibold">{title}</h2>
            <ul className="mt-3 space-y-1">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-block py-1 text-slate-600 hover:text-brand">{label}</Link></li>)}</ul>
          </nav>
        ))}
      </div>
      <p className="mx-auto max-w-[1200px] border-t border-line px-5 py-6 text-sm text-slate-600">© {new Date().getFullYear()} {BRAND}</p>
    </footer>
  );
}
