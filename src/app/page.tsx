import Link from "next/link";
import { Flag, Icon } from "@/components/ui";
import { ProofGallery } from "@/components/ProofGallery";
import { getCatalog } from "@/lib/catalog-server";
import { cityPrice, cleanPrice, durationLabel, formatFcfa, planPrice, quote } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

const PAYMENTS: [string, string][] = [["Orange Money", "/payments/orange-money.png"], ["MTN MoMo", "/payments/mtn-momo.png"], ["Wave", "/payments/wave.png"], ["Moov Money", "/payments/moov-money.png"], ["Airtel Money", "/payments/airtel-money.png"], ["Visa", "/payments/visa.svg"], ["Mastercard", "/payments/mastercard.svg"]];
const INCLUDED = ["IP résidentielle ISP dédiée", "Ciblage par pays et par ville", "HTTP et SOCKS5", "Bande passante illimitée", "Sessions illimitées", "Livraison en 2 minutes", "Remplacement gratuit sous 24 h", "Support en français sur WhatsApp"];
const PLAN_NOTE: Record<number, string> = { 1: "Pour tester une IP avant de vous engager", 30: "Pour lancer un compte TikTok ou YouTube", 60: "Pour faire grandir un compte sans changer d'IP", 90: "Pour vos comptes installés, au meilleur prix" };
const TOOLS: [string, string][] = [["AdsPower", "PC"], ["Multilogin", "PC"], ["GoLogin", "PC"], ["Dolphin Anty", "PC"], ["Super Proxy", "iPhone"], ["Shadowrocket", "iPhone"]];
const COMPARE: [string, string, string][] = [
  ["Paiement Mobile Money (Orange, MTN, Wave)", "Oui", "Rarement : carte ou crypto"],
  ["Prix affiché en FCFA", "Oui", "En dollars"],
  ["Minimum d'achat", "1 IP", "Souvent des packs"],
  ["Support en français, sur WhatsApp", "Oui", "Anglais, par ticket"],
  ["Guides TikTok, YouTube, AdsPower", "Oui", "Documentation technique"],
  ["Remplacement gratuit sous 24 h", "Oui", "Selon conditions"],
];

export default async function Home() {
  const [cat, prices] = await Promise.all([getCatalog(), getPrices()]);
  const inStock = cat.countries.filter((c) => c.inStock);
  const plans = cat.plans.slice(0, 4);
  const bestDays = plans.some((p) => p.days === 60) ? 60 : plans[Math.min(1, plans.length - 1)]?.days;
  const from = Math.round(Math.min(...plans.filter((p) => p.days >= 30).map((p) => planPrice(prices, p.days) / Math.max(1, p.days / 30))));
  const month = plans.find((p) => p.days === 30) ?? plans[0];
  const buy = (q: Record<string, string>) => `/dashboard/buy?${new URLSearchParams(q)}`;

  const FAQ: [string, string][] = [
    ["Combien de temps pour recevoir mon IP ?", "Environ 2 minutes après le paiement. Vos identifiants s'affichent dans votre espace et arrivent par email."],
    ["Puis-je garder la même IP ?", "Oui. Prolongez-la avant sa date d'expiration depuis votre espace : l'adresse ne change pas."],
    ["Quels pays sont disponibles ?", `${inStock.length} pays en ce moment, dont l'Allemagne, la France, le Royaume-Uni, les États-Unis et l'Espagne. Le stock est mis à jour en direct.`],
    ["Et si mon IP ne fonctionne pas ?", "Vous pouvez demander son remplacement gratuit pendant les 24 heures qui suivent l'achat."],
    ["Comment payer ?", "Orange Money, MTN MoMo, Wave, Moov Money, Airtel Money ou carte Visa ou Mastercard, en FCFA."],
  ];

  const demo = inStock.find((c) => c.code === "DE") ?? inStock[0];
  const demoCity = demo?.cities.find((x) => x.inStock)?.name ?? "";

  return (
    <>
      <section className="px-5 pt-16 pb-14 md:pt-20">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-[1.1fr_1fr] [&>*]:min-w-0">
          <div>
            <span className="eyebrow">Le proxy des créateurs de contenu</span>
            <h1 className="mt-5 text-[36px] leading-[1.1] font-bold tracking-[-0.03em] md:text-[44px]">
              Publiez depuis l&apos;Afrique.<br />Visez les marchés qui paient.
            </h1>
            <ul className="mt-7 grid gap-2.5 text-[15px] text-slate-700">
              {[
                `IP résidentielles fixes dans ${inStock.length} pays`,
                "Ciblage par pays et par ville",
                "Une IP dédiée, rien qu'à vous",
                "HTTP et SOCKS5, bande passante illimitée",
                "Paiement Orange Money, MTN, Wave ou carte",
                "Remplacement gratuit sous 24 h",
              ].map((t) => <li key={t} className="flex gap-2.5"><Icon name="check" size={18} className="mt-0.5 shrink-0 text-brand" />{t}</li>)}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dashboard/buy" className="btn-primary min-w-40">Acheter</Link>
              <Link href="#tarifs" className="btn-ghost min-w-40">Voir les tarifs</Link>
            </div>
            <p className="mt-4 text-sm text-slate-500">À partir de {formatFcfa(from)} par IP et par mois.</p>
          </div>

          {demo && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 shadow-[0_24px_48px_-28px_rgba(15,23,42,.35)]">
              <div className="rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                  <span className="text-sm font-semibold">Mes proxies</span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">Actif</span>
                </div>
                <div className="space-y-4 p-5">
                  <div className="flex items-center gap-3">
                    <Flag code={demo.code} size="lg" />
                    <div>
                      <p className="font-semibold">{demoCity ? `${demoCity}, ${demo.name}` : demo.name}</p>
                      <p className="text-[13px] text-slate-500">ISP statique · expire dans 30 jours</p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3.5 py-3 font-mono text-[13px] text-slate-700">
                    <span className="truncate">203.0.113.36:12323:ipv_k7m2:••••••</span>
                    <span className="flex shrink-0 items-center gap-1.5 font-sans text-xs font-semibold text-brand"><Icon name="copy" size={14} />Copier</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    {[["HTTP", "12323"], ["SOCKS5", "12324"], ["Trafic", "Illimité"]].map(([k, v]) => (
                      <div key={k} className="rounded-lg border border-slate-100 px-2 py-2.5"><p className="text-slate-500">{k}</p><p className="mt-0.5 font-semibold">{v}</p></div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="mx-auto mt-16 max-w-6xl border-t border-slate-200 pt-8">
          <p className="text-center text-[13px] font-medium text-slate-500">Compatible avec vos outils</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
            {TOOLS.map(([t]) => <span key={t} className="text-[17px] font-semibold tracking-tight text-slate-400">{t}</span>)}
          </div>
        </div>
      </section>

      <section id="pays" className="scroll-mt-16 border-y border-slate-200 bg-slate-50 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">Les pays que visent les créateurs</h2>
          <p className="mt-3 mb-10 text-center text-slate-500">La même adresse tant que vous renouvelez. Stock mis à jour en direct.</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            {inStock.slice(0, 12).map((c) => {
              const cities = c.cities.filter((x) => x.inStock);
              return (
                <Link key={c.code} href={buy({ country: c.code })} className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-brand/40">
                  <Flag code={c.code} size="lg" />
                  <h3 className="mt-3 text-[15px] font-semibold">{c.name}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{cities.length ? `${cities.length} ville${cities.length > 1 ? "s" : ""}` : "Ville au hasard"}</p>
                </Link>
              );
            })}
          </div>
          <div className="mt-8 text-center">
            <Link href="/pays" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">Voir les {cat.countries.length} pays <Icon name="arrow" size={16} /></Link>
          </div>
        </div>
      </section>

      <section id="tarifs" className="scroll-mt-16 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-center text-3xl font-bold tracking-tight md:text-4xl">Tarifs des proxies ISP</h2>
          <p className="mt-3 mb-12 text-center text-slate-500">Prix par IP, en FCFA. Pas d&apos;abonnement, vous renouvelez quand vous voulez.</p>
          <div className={`grid gap-4 sm:grid-cols-2 ${plans.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
            {plans.map((p) => {
              const best = p.days === bestDays;
              const price = planPrice(prices, p.days);
              const months = p.days / 30;
              const perMonth = Math.round(price / Math.max(1, months));
              const saving = month && months > 1 ? Math.round((1 - perMonth / planPrice(prices, month.days)) * 100) : 0;
              return (
                <div key={p.id} className={`relative flex flex-col rounded-2xl bg-white p-6 ${best ? "border-2 border-brand shadow-[0_16px_36px_-18px_rgba(10,85,255,.4)]" : "border border-slate-200"}`}>
                  {best && <span className="absolute -top-3 left-6 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Le plus choisi</span>}
                  <h3 className="text-[15px] font-semibold text-slate-600">{durationLabel(p.days)}</h3>
                  <div className="mt-3 text-[36px] leading-none font-bold tracking-tight">{formatFcfa(price)}</div>
                  <p className="mt-2 min-h-10 text-sm leading-5 text-slate-500">{months > 1 ? `soit ${formatFcfa(perMonth)} par mois${saving > 0 ? `, économie de ${saving} %` : ""}` : "par IP"}</p>
                  <p className="mt-3 flex-1 text-sm text-slate-600">{PLAN_NOTE[p.days] ?? ""}</p>
                  <Link href={buy({ days: String(p.days) })} className={`mt-6 ${best ? "btn-primary" : "btn-ghost"}`}>Acheter</Link>
                </div>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 rounded-2xl border border-slate-200 p-6 md:grid-cols-[180px_1fr]">
            <p className="font-semibold">Inclus dans chaque offre</p>
            <ul className="grid gap-x-6 gap-y-3 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-4">
              {INCLUDED.map((t) => <li key={t} className="flex gap-2"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand" />{t}</li>)}
            </ul>
          </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            En option, pour 1 mois : ville au choix +{formatFcfa(cityPrice(prices, month?.days ?? 30))}, IP vierge 0 % Fraud Score +{formatFcfa(cleanPrice(prices, month?.days ?? 30))}.
            {month && <> Remise automatique : 3 IP pour {formatFcfa(quote(3, month.days, {}, prices).total)}, 5 IP pour {formatFcfa(quote(5, month.days, {}, prices).total)}.</>}
          </p>

          <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-3">
            <span className="mr-2 text-sm text-slate-500">Paiement accepté</span>
            {PAYMENTS.map(([n, color]) => (
              <span key={n} className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700">
                <img src={color} alt="" width={22} height={22} className={`h-[22px] w-[22px] rounded-[5px] ${color.endsWith(".svg") ? "ring-1 ring-slate-200" : ""}`} />
                {n}
              </span>
            ))}
          </div>
        </div>
      </section>

      <section id="comparatif" className="scroll-mt-16 border-y border-slate-200 bg-slate-50 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Pensé pour vous, pas pour les data centers</h2>
          <p className="mt-3 mb-10 max-w-xl text-slate-500">Les grands fournisseurs vendent au monde entier. Nous vendons aux créateurs, en Afrique.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[560px] text-left text-[15px]">
              <thead>
                <tr className="text-xs font-semibold tracking-wide uppercase">
                  <th className="bg-slate-50 px-5 py-4" />
                  <th className="bg-brand px-5 py-4 text-white">IPviral</th>
                  <th className="bg-slate-50 px-5 py-4 text-slate-500">Fournisseurs classiques</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map(([k, a, b]) => (
                  <tr key={k} className="border-t border-slate-200">
                    <td className="px-5 py-4">{k}</td>
                    <td className="bg-brand-50 px-5 py-4 font-semibold text-brand">{a}</td>
                    <td className="px-5 py-4 text-slate-500">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <ProofGallery />

      <section id="faq" className="scroll-mt-16 border-t border-slate-200 bg-slate-50 py-24">
        <div className="mx-auto max-w-3xl px-5">
          <h2 className="mb-6 text-center text-3xl font-bold tracking-tight md:text-4xl">Questions fréquentes</h2>
          {FAQ.map(([q, a], i) => (
            <details key={q} open={i === 0} className="group border-b border-slate-200 py-5">
              <summary className="flex cursor-pointer list-none justify-between gap-4 text-[17px] font-semibold">
                {q}<span className="text-xl leading-none font-normal text-slate-400 group-open:rotate-45 transition-transform">+</span>
              </summary>
              <p className="mt-2.5 text-[15px] text-slate-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="py-24 text-center">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Votre IP est prête dans 2 minutes.</h2>
          <p className="mt-3 text-slate-500">À partir de {formatFcfa(from)} par mois. Payez en Mobile Money.</p>
          <Link href="/dashboard/buy" className="btn-primary mt-8">Commencer</Link>
        </div>
      </section>
    </>
  );
}
