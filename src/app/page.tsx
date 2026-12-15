import Link from "next/link";
import { Icon } from "@/components/ui";
import { ProofGallery } from "@/components/ProofGallery";
import { getCatalog } from "@/lib/catalog-server";
import { durationLabel, formatFcfa, optionFee, planPrice, quote } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

const PAYMENTS = ["Orange Money", "MTN MoMo", "Wave", "Moov Money", "Airtel Money", "Visa / Mastercard"];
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
  const plans = cat.plans.filter((p) => p.days >= 30).slice(0, 3);
  const trial = cat.plans.find((p) => p.days < 30);
  const from = Math.round(Math.min(...plans.map((p) => planPrice(prices, p.days) / Math.max(1, p.days / 30))));
  const month = plans.find((p) => p.days === 30) ?? plans[0];
  const buy = (q: Record<string, string>) => `/dashboard/buy?${new URLSearchParams(q)}`;

  const FAQ: [string, string][] = [
    ["Combien de temps pour recevoir mon IP ?", "Environ 2 minutes après le paiement. Vos identifiants s'affichent dans votre espace et arrivent par email."],
    ["Puis-je garder la même IP ?", "Oui. Prolongez-la avant sa date d'expiration depuis votre espace : l'adresse ne change pas."],
    ["Quels pays sont disponibles ?", `${inStock.length} pays en ce moment, dont l'Allemagne, la France, le Royaume-Uni, les États-Unis et l'Espagne. Le stock est mis à jour en direct.`],
    ["Et si mon IP ne fonctionne pas ?", "Vous pouvez demander son remplacement gratuit pendant les 24 heures qui suivent l'achat."],
    ["Comment payer ?", "Orange Money, MTN MoMo, Wave, Moov Money, Airtel Money ou carte Visa / Mastercard, en FCFA."],
  ];

  return (
    <>
      <section className="px-5 pt-20 pb-16 text-center md:pt-24">
        <div className="mx-auto max-w-6xl">
          <span className="eyebrow">Le proxy des créateurs de contenu</span>
          <h1 className="mx-auto mt-5 max-w-4xl text-[40px] leading-[1.08] font-bold tracking-[-0.03em] md:text-[56px]">
            Publiez depuis l&apos;Afrique.<br />Visez les marchés qui paient.
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600 md:text-[19px]">
            Des IP fixes en Allemagne, en France, au Royaume-Uni, aux États-Unis, en Espagne et dans {Math.max(0, inStock.length - 5)} autres pays pour vos comptes TikTok et YouTube. Payées en Mobile Money, livrées en 2 minutes.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="#tarifs" className="btn-primary">Choisir mon IP — dès {formatFcfa(from)}</Link>
            <Link href="#comparatif" className="btn-ghost">Pourquoi IPviral</Link>
          </div>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            {PAYMENTS.map((p) => <span key={p} className="rounded-full border border-slate-200 px-3 py-1.5 text-[13px] text-slate-600">{p}</span>)}
          </div>
          <div className="mt-16 grid grid-cols-2 overflow-hidden rounded-2xl border border-slate-200 text-left md:grid-cols-4">
            {[
              [month ? formatFcfa(planPrice(prices, month.days)) : "", "par IP et par mois"],
              ["2 minutes", "entre le paiement et l'IP"],
              [`${inStock.length} pays`, "en stock en ce moment"],
              ["HTTP · SOCKS5", "bande passante illimitée"],
            ].map(([k, v], i) => (
              <div key={k} className={`p-6 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t md:border-t-0 md:border-l" : ""} border-slate-200`}>
                <strong className="block text-[22px] tracking-tight">{k}</strong>
                <span className="text-sm text-slate-500">{v}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="pays" className="scroll-mt-16 border-y border-slate-200 bg-slate-50 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Les pays que visent les créateurs</h2>
              <p className="mt-3 text-slate-500">IP résidentielles ISP fixes : la même adresse tant que vous renouvelez. Stock mis à jour en direct.</p>
            </div>
            <Link href="/pays" className="btn-ghost btn-sm">Voir les {cat.countries.length} pays</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {inStock.slice(0, 10).map((c) => {
              const cities = c.cities.filter((x) => x.inStock);
              return (
                <Link key={c.code} href={buy({ country: c.code })} className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-brand/40">
                  <span className="code-badge">{c.code}</span>
                  <h3 className="mt-3.5 font-semibold">{c.name}</h3>
                  <p className="mt-1 text-[13px] text-slate-500">{cities.length ? cities.slice(0, 3).map((x) => x.name).join(", ") + (cities.length > 3 ? ` +${cities.length - 3}` : "") : "Ville au hasard"}</p>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section id="tarifs" className="scroll-mt-16 py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Un seul produit. Trois durées.</h2>
          <p className="mt-3 mb-10 text-slate-500">Prix par IP, en FCFA, sans frais cachés.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {plans.map((p, i) => {
              const best = i === 1;
              const price = planPrice(prices, p.days);
              const months = p.days / 30;
              const perMonth = Math.round(price / months);
              const saving = month && p.days !== month.days ? Math.round((1 - perMonth / planPrice(prices, month.days)) * 100) : 0;
              return (
                <div key={p.id} className={`flex flex-col rounded-2xl p-7 ${best ? "border-2 border-brand shadow-[0_12px_32px_-16px_rgba(10,85,255,.35)]" : "border border-slate-200"}`}>
                  <span className="h-[18px] text-xs font-semibold text-brand">{best ? "Le plus choisi" : ""}</span>
                  <h3 className="mt-1.5 text-[15px] font-semibold text-slate-600">{durationLabel(p.days)}</h3>
                  <div className="mt-2.5 text-[40px] font-bold tracking-tight">{formatFcfa(price)}</div>
                  <div className="text-sm text-slate-500">{months > 1 ? `${formatFcfa(perMonth)} / mois${saving > 0 ? ` · −${saving} %` : ""}` : "pour démarrer"}</div>
                  <ul className="my-6 grid flex-1 gap-2.5 text-sm text-slate-600">
                    {[months > 1 ? `Même IP pendant ${durationLabel(p.days)}` : "IP fixe dédiée", "HTTP et SOCKS5, bande passante illimitée", "Remplacement gratuit sous 24 h"].map((t) => (
                      <li key={t} className="flex gap-2.5"><Icon name="check" size={16} className="mt-0.5 shrink-0 text-brand" />{t}</li>
                    ))}
                  </ul>
                  <Link href={buy({ days: String(p.days) })} className={best ? "btn-primary" : "btn-ghost"}>Choisir</Link>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-sm text-slate-500">
            {trial && <>Essai {durationLabel(trial.days)} : {formatFcfa(planPrice(prices, trial.days))} · </>}
            Ville au choix +{formatFcfa(optionFee(prices.city, 30))} / mois · IP vierge 0 % Fraud Score +{formatFcfa(optionFee(prices.clean, 30))} / mois ·
            {month && <> 3 IP : {formatFcfa(quote(3, month.days, {}, prices).total)} · 5 IP : {formatFcfa(quote(5, month.days, {}, prices).total)}</>}
          </p>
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

      <section className="py-24">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Se connecte à vos outils</h2>
          <p className="mt-3 mb-10 text-slate-500">Collez l&apos;IP au format ip:port:user:pass. C&apos;est tout.</p>
          <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
            {TOOLS.map(([t, d]) => (
              <div key={t} className="rounded-xl border border-slate-200 px-3 py-5 text-center">
                <p className="text-sm font-semibold">{t}</p>
                <p className="text-xs text-slate-500">{d}</p>
              </div>
            ))}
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
