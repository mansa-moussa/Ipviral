import Link from "next/link";
import { HomeHero } from "@/components/HomeHero";
import { ProofGallery } from "@/components/ProofGallery";
import { Flag, Icon, Stock } from "@/components/ui";
import { explorerCountries } from "@/lib/catalog";
import { getCatalog } from "@/lib/catalog-server";
import { cityPrice, cleanPrice, durationLabel, formatFcfa, planPrice, quote } from "@/lib/pricing";
import { getPrices, getSupport } from "@/lib/settings";
import { plural } from "@/lib/text";

export const dynamic = "force-dynamic";

const PAYMENTS: [string, string][] = [["Orange Money", "/payments/orange-money.png"], ["MTN MoMo", "/payments/mtn-momo.png"], ["Wave", "/payments/wave.png"], ["Moov Money", "/payments/moov-money.png"], ["Airtel Money", "/payments/airtel-money.png"], ["Visa", "/payments/visa.svg"], ["Mastercard", "/payments/mastercard.svg"]];
const PLAN_NOTE: Record<number, string> = { 1: "Pour tester une IP avant de vous engager", 30: "Pour lancer un compte TikTok ou YouTube", 60: "Pour faire grandir un compte sans changer d'IP", 90: "Pour vos comptes installés" };
const TOOLS = ["AdsPower", "Multilogin", "GoLogin", "Dolphin Anty", "Super Proxy", "Shadowrocket"];
const h2 = "big-title";

export default async function Home() {
  const [cat, prices, support] = await Promise.all([getCatalog(), getPrices(), getSupport()]);
  const inStock = explorerCountries(cat).filter((c) => c.inStock);
  const plans = cat.plans.slice(0, 4);
  const month = plans.find((p) => p.days === 30) ?? plans[0];
  const best = plans.some((p) => p.days === 60) ? 60 : plans[Math.min(1, plans.length - 1)].days;
  const buy = (q: Record<string, string>) => `/dashboard/buy?${new URLSearchParams(q)}`;
  const help = support.whatsapp ? "Support en français sur WhatsApp" : "Support en français";

  const included = ["IP résidentielle ISP dédiée", "HTTP et SOCKS5", "Bande passante illimitée", "Sessions illimitées", "Livraison en 2 minutes", "Remplacement gratuit sous 24 h", "Ciblage par pays et par ville", help];
  const compare: [string, string, string][] = [
    ["Paiement Mobile Money", "Orange, MTN, Wave, Moov, Airtel", "Rarement : carte ou crypto"],
    ["Prix", "Affiché en FCFA", "En dollars"],
    ["Minimum d'achat", "1 IP", "Souvent des packs"],
    ["Support", support.whatsapp ? "En français, sur WhatsApp" : "En français", "En anglais, par ticket"],
    ["Guides", "TikTok, YouTube, AdsPower", "Documentation technique"],
    ["IP bloquée", "Remplacée gratuitement sous 24 h", "Selon conditions"],
  ];
  const faq: [string, string][] = [
    ["Combien de temps pour recevoir mon IP ?", "Environ 2 minutes après le paiement. Vos identifiants s'affichent dans votre espace et arrivent par email."],
    ["Puis-je garder la même IP ?", "Oui. Prolongez-la avant sa date d'expiration depuis votre espace : l'adresse ne change pas."],
    ["Quels pays sont disponibles ?", `${inStock.length} pays en ce moment, dont l'Allemagne, la France, le Royaume-Uni, les États-Unis et l'Espagne. Le stock est mis à jour en direct.`],
    ["Et si mon IP ne fonctionne pas ?", "Vous pouvez demander son remplacement gratuit pendant les 24 heures qui suivent l'achat."],
    ["Comment payer ?", "Orange Money, MTN MoMo, Wave, Moov Money, Airtel Money ou carte Visa ou Mastercard, en FCFA. Le paiement se fait sur la page sécurisée de notre partenaire Moneroo : nous ne voyons ni votre code ni votre numéro de carte."],
    ["Mon compte est-il protégé ?", "Vous pouvez activer la double authentification, voir les appareils connectés et les déconnecter depuis vos paramètres."],
  ];

  return (
    <>
      <HomeHero countries={inStock} plans={plans.map((p) => p.days)} prices={prices} />

      <section aria-label="Outils compatibles">
        <hr className="seam" />
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-10 gap-y-4 px-5 py-7">
          <p className="text-[15px] text-slate-600">Compatible avec vos outils</p>
          {TOOLS.map((t) => <span key={t} className="metal text-xl font-bold tracking-[-0.04em]">{t}</span>)}
        </div>
        <hr className="seam" />
      </section>

      <section className="py-24 md:py-28">
        <div className="mx-auto grid max-w-[1200px] items-center gap-x-16 gap-y-12 px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className={h2}>Copiez, collez, publiez.</h2>
            <p className="mt-5 max-w-[460px] text-[17px] leading-7 text-slate-600">Votre IP arrive dans votre espace avec ses quatre informations. Un bouton copie la ligne entière, au format que votre outil attend.</p>
            <ul className="mt-7 space-y-3 text-[16px] leading-6">
              {["La même adresse tant que vous prolongez", "Une IP rien qu'à vous, jamais partagée", "Guide pas à pas pour iPhone et PC"].map((t) => (
                <li key={t} className="flex gap-3"><Icon name="check" size={22} className="mt-px shrink-0 text-brand" />{t}</li>
              ))}
            </ul>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section id="pays" className="scroll-mt-20 brushed py-24 md:py-28">
        <div className="mx-auto max-w-[1200px] px-5">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 className={`${h2} max-w-[620px]`}>{inStock.length} pays en stock, jusqu&apos;à la ville</h2>
            <Link href="/pays" className="btn-ghost h-12 px-6 text-base">Voir tous les pays<Icon name="arrow" size={20} /></Link>
          </div>
          <ul className="mt-12 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {inStock.slice(0, 12).map((c) => (
              <li key={c.code}>
                <Link href={buy({ country: c.code })} className="opt flex items-center gap-4 px-5 py-4">
                  <Flag code={c.code} size="lg" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-[17px] font-semibold">{c.name}</span><span className="text-sm text-muted">{c.cities.length ? plural(c.cities.length, "ville") : "Ville au hasard"}</span></span>
                  <Stock />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="tarifs" className="scroll-mt-20 py-24 md:py-28">
        <div className="mx-auto max-w-[1200px] px-5">
          <h2 className={h2}>Un prix par IP, en FCFA</h2>
          <p className="mt-4 text-[17px] text-slate-600">Pas d&apos;abonnement. Vous prolongez quand vous voulez.</p>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => {
              const top = p.days === best;
              const price = planPrice(prices, p.days);
              const months = p.days / 30;
              const perMonth = Math.round(price / Math.max(1, months));
              const saving = months > 1 ? Math.round((1 - perMonth / planPrice(prices, month.days)) * 100) : 0;
              // Le plus choisi reprend le métal noir de l'espace client.
              return (
                <div key={p.id} className={`panel flex flex-col text-fg ${top ? "app dark shadow-[0_30px_60px_-26px_rgba(10,85,255,.75)]!" : ""}`}>
                  <h3 className="flex min-h-[30px] flex-wrap items-center justify-between gap-2 text-[17px] font-semibold">{durationLabel(p.days)}{top && <span className="band rounded-full px-3 py-1 text-[13px] font-bold">Le plus choisi</span>}</h3>
                  <p className={`mt-6 pb-1 text-[42px] leading-none font-bold tracking-[-0.055em] ${top ? "glow" : "metal"}`}>{formatFcfa(price)}</p>
                  <p className="mt-2 min-h-10 text-sm leading-5 text-muted">{months > 1 ? `${formatFcfa(perMonth)} par mois${saving > 0 ? `, soit ${saving} % de moins` : ""}` : "par IP"}</p>
                  <p className="mt-2 flex-1 text-[15px] leading-6 text-(--x-soft)">{PLAN_NOTE[p.days] ?? ""}</p>
                  <Link href={buy({ days: String(p.days) })} className={`${top ? "btn-primary" : "btn-ghost"} mt-7 h-12`}>Commander</Link>
                </div>
              );
            })}
          </div>

          <div className="mt-10 grid gap-x-16 gap-y-8 lg:grid-cols-[1fr_380px]">
            <div>
              <h3 className="text-lg font-semibold">Inclus avec chaque IP</h3>
              <ul className="mt-4 grid gap-x-8 gap-y-3 text-[15px] leading-6 text-slate-700 sm:grid-cols-2">
                {included.map((t) => <li key={t} className="flex gap-2.5"><Icon name="check" size={20} className="mt-0.5 shrink-0 text-brand" />{t}</li>)}
              </ul>
            </div>
            <div>
              <h3 className="text-lg font-semibold">En option et en lot, pour 1 mois</h3>
              <dl className="mt-4 text-[15px] leading-6 text-slate-700">
                {[
                  ["Ville au choix", `+${formatFcfa(cityPrice(prices, month.days))}`],
                  ["IP vierge, 0 % Fraud Score", `+${formatFcfa(cleanPrice(prices, month.days))}`],
                  ["3 IP", formatFcfa(quote(3, month.days, {}, prices).total)],
                  ["5 IP", formatFcfa(quote(5, month.days, {}, prices).total)],
                ].map(([k, v]) => <div key={k} className="flex justify-between gap-4 border-b border-line py-2.5 first:pt-0"><dt>{k}</dt><dd className="font-semibold whitespace-nowrap">{v}</dd></div>)}
              </dl>
            </div>
          </div>

          <ul aria-label="Moyens de paiement" className="mt-12 flex flex-wrap items-center gap-3">
            {PAYMENTS.map(([n, src]) => (
              <li key={n} className="opt inline-flex h-12 items-center gap-2.5 px-4 text-sm font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" width={26} height={26} loading="lazy" className="size-[26px] rounded-md" />{n}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="comparatif" className="scroll-mt-20 brushed py-24 md:py-28">
        <div className="mx-auto max-w-[1200px] px-5">
          <h2 className={`${h2} max-w-[700px]`}>Les grands fournisseurs vendent au monde entier. Nous vendons aux créateurs, en Afrique.</h2>
          <div className="panel mt-12 overflow-x-auto sm:!px-8">
            <table className="w-full text-left text-sm sm:text-base [&_td]:px-3 [&_th]:py-4 sm:[&_td]:px-6">
              <thead><tr><th className="w-[30%] pb-4"><span className="sr-only">Critère</span></th><th className="rounded-t-2xl bg-cta/8 px-3 py-4 text-lg font-bold sm:px-6"><span className="glow block">IPviral</span></th><th className="px-3 py-4 align-bottom font-medium text-slate-600 sm:px-6">Fournisseurs classiques</th></tr></thead>
              <tbody>
                {compare.map(([k, a, b]) => (
                  <tr key={k} className="[&>*]:border-t [&>*]:border-line"><th className="py-4 pr-4 font-medium">{k}</th><td className="bg-cta/8 py-4 font-semibold">{a}</td><td className="py-4 text-slate-600">{b}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <ProofGallery />

      <section id="faq" className="scroll-mt-20 py-24 md:py-28">
        <div className="mx-auto grid max-w-[1200px] gap-x-16 gap-y-10 px-5 lg:grid-cols-[360px_1fr]">
          <div>
            <h2 className={h2}>Questions fréquentes</h2>
            <p className="mt-4 text-[17px] leading-7 text-slate-600">Vous ne trouvez pas la réponse ? <Link href="/support" className="link font-semibold whitespace-nowrap">Écrivez-nous</Link></p>
          </div>
          <div className="space-y-3">
            {faq.map(([q, a], i) => (
              <details key={q} open={i === 0} className="group panel !py-0">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {q}<Icon name="down" size={24} className="shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-[640px] pb-6 text-base leading-7 text-slate-600">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="px-5 pb-20">
        <div className="app dark gleam panel mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-8 rounded-[28px] !px-7 !py-14 shadow-[0_40px_80px_-40px_rgba(10,85,255,.7)]! sm:!px-14">
          <div>
            <h2 className={h2}>Votre IP est prête dans 2 minutes.</h2>
            <p className="mt-3 text-[17px] text-(--x-soft)">À partir de {formatFcfa(Math.min(...plans.map((p) => planPrice(prices, p.days))))}. Payez en Mobile Money.</p>
          </div>
          <Link href="/dashboard/buy" className="btn-primary btn-lg">Commander une IP</Link>
        </div>
      </section>
    </>
  );
}

/** Aperçu de l'espace client avec ses vraies couleurs. L'adresse est réservée aux exemples (RFC 5737). */
function ProductPreview() {
  return (
    <div className="app dark min-w-0 rounded-[28px] bg-page p-4 text-fg shadow-[0_40px_80px_-40px_rgba(2,8,23,.7)] sm:p-7" aria-label="Aperçu de l'espace client">
      <div className="panel space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex items-center gap-3"><Flag code="DE" size="lg" /><span><span className="section-title block">Berlin, Allemagne</span><span className="text-sm text-muted">ISP statique, 30 jours restants</span></span></span>
          <span className="chip tone-ok">Active</span>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-line bg-inner p-2 pl-4">
          <code className="min-w-0 flex-1 truncate font-mono text-sm">203.0.113.36:12323:ipv_k7m2:x4Wq91</code>
          <span className="btn-primary btn-sm shrink-0" aria-hidden>Copier</span>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-4 text-sm sm:grid-cols-4">
          {[["IP", "203.0.113.36"], ["Port HTTP", "12323"], ["Port SOCKS5", "12324"], ["Trafic", "Illimité"]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="mt-0.5 font-mono text-[13px]">{v}</dd></div>)}
        </dl>
        <div className="flex flex-wrap gap-2" aria-hidden><span className="btn-outline">Prolonger cette IP</span><span className="btn-outline">Remplacer l&apos;IP</span></div>
      </div>
    </div>
  );
}
