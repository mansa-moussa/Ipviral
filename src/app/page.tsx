import Link from "next/link";
import { PriceSimulator } from "@/components/PriceSimulator";
import { COUNTRIES } from "@/lib/catalog";
import { BASE_PRICE, formatFcfa } from "@/lib/pricing";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

const TOOLS = ["AdsPower", "Dolphin{anty}", "GoLogin", "Multilogin", "Shadowrocket"];
const FEATURES = [
  ["⚡", "Livraison en 2 minutes", "Payez, vos identifiants s'affichent automatiquement et arrivent par email."],
  ["📱", "Sans carte internationale", "Orange Money, MTN MoMo, Wave, Moov, Airtel ou carte locale, en FCFA."],
  ["🛡️", "Remplacement 24h", "IP bloquée sur votre plateforme cible ? Remplacement gratuit en 1 clic pendant 24h."],
  ["📍", "Choisissez votre ville", "New York, Miami, Paris, Londres, Toronto… ou ville au hasard, incluse."],
  ["💎", "IP vierge 0 % Fraud Score", "En option : IP jamais utilisée, vérifiée à la main, pour vos comptes les plus sensibles."],
  ["🔁", "Gardez la même IP", "Prolongez exactement la même adresse IP pour 1, 3 ou 6 mois."],
];
const FAQ = [
  ["C'est quoi un proxy ISP statique ?", "Une adresse IP fixe attribuée par un vrai fournisseur d'accès (pas un datacenter), dédiée à vous seul. Elle est vue comme une connexion résidentielle stable : idéale pour gérer plusieurs comptes sans changer d'IP."],
  ["HTTP ou SOCKS5 ?", "Les deux sont inclus. Choisissez le format dans votre espace et copiez-le au format ip:port:user:pass."],
  ["La bande passante est-elle limitée ?", "Non, elle est illimitée."],
  ["Que se passe-t-il à l'expiration ?", "Vous recevez un rappel 3 jours avant. Sans renouvellement, l'IP est désactivée et peut être réattribuée."],
];

export default async function Home() {
  const surcharges = await getSurcharges();
  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="grid gap-10 py-10 md:grid-cols-2 md:py-20">
        <div className="space-y-6">
          <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300">Proxies ISP dédiés · HTTP & SOCKS5 · Bande passante illimitée</span>
          <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
            Votre IP USA, France ou UK <span className="text-emerald-400">payée en Mobile Money</span>, prête en 2 minutes.
          </h1>
          <p className="text-lg text-slate-300">Pour les créateurs, e-commerçants et gestionnaires multi-comptes. Dès <b>{formatFcfa(BASE_PRICE[6] / 6)}</b>/mois, sans carte bancaire internationale ni crypto.</p>
          <div>
            <p className="label">Compatible avec</p>
            <div className="flex flex-wrap gap-2">{TOOLS.map((t) => <span key={t} className="rounded-lg bg-slate-800 px-3 py-1 text-sm">{t}</span>)}</div>
          </div>
        </div>
        <div id="tarifs" className="scroll-mt-20"><PriceSimulator surcharges={surcharges} /></div>
      </section>

      <section className="grid gap-4 pb-12 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([i, t, d]) => (
          <div key={t} className="card"><div className="text-2xl">{i}</div><h3 className="mt-2 font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></div>
        ))}
      </section>

      <section className="pb-12">
        <h2 className="mb-1 text-2xl font-bold">Comment ça marche</h2>
        <p className="mb-4 text-sm text-slate-400">De la commande à la connexion en moins de 2 minutes.</p>
        <ol className="grid gap-4 sm:grid-cols-3">
          {[
            ["Configurez", "Pays, ville, quantité et durée : le prix s'affiche en direct, en FCFA."],
            ["Payez en Mobile Money", "Orange Money, MTN MoMo, Wave, Moov, Airtel ou carte bancaire."],
            ["Connectez-vous", "Vos identifiants s'affichent dans votre espace : copiez-les dans AdsPower, GoLogin…"],
          ].map(([t, d], i) => (
            <li key={t} className="card"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 font-bold text-slate-950">{i + 1}</span><h3 className="mt-3 font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></li>
          ))}
        </ol>
      </section>

      <section id="localisations" className="scroll-mt-20 pb-12">
        <h2 className="mb-1 text-2xl font-bold">Localisations disponibles</h2>
        <p className="mb-4 text-sm text-slate-400">Ville au hasard incluse, ou choisissez votre ville (+{formatFcfa(surcharges.city)} / IP / mois).</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {COUNTRIES.map((c) => (
            <Link key={c.code} href={`/dashboard/buy?country=${c.code}`} className="card block hover:border-emerald-500/60">
              <p className="text-2xl">{c.flag}</p>
              <p className="mt-1 font-semibold">{c.name}</p>
              <p className="mt-1 text-xs text-slate-400">{c.cities.join(" · ")}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="pb-12">
        <h2 className="mb-1 text-2xl font-bold">Tarifs</h2>
        <p className="mb-4 text-sm text-slate-400">Proxy ISP statique dédié · HTTP & SOCKS5 · bande passante illimitée · prix par IP.</p>
        <div className="grid gap-4 sm:grid-cols-3">
          {([1, 3, 6] as const).map((m) => (
            <div key={m} className={`card flex flex-col ${m === 3 ? "border-emerald-500" : ""}`}>
              <p className="text-slate-400">{m === 1 ? "Standard" : m === 3 ? "Populaire" : "Pro"} · {m} mois {m === 3 && <span className="text-emerald-400">· Recommandé</span>}</p>
              <p className="mt-2 text-3xl font-bold">{formatFcfa(BASE_PRICE[m])}</p>
              <p className="text-sm text-slate-400">{formatFcfa(BASE_PRICE[m] / m)} / mois{m > 1 && ` · économisez ${formatFcfa(BASE_PRICE[1] * m - BASE_PRICE[m])}`}</p>
              <ul className="my-4 space-y-1 text-sm text-slate-300">
                <li>✓ IP dédiée, rien que pour vous</li><li>✓ HTTP & SOCKS5</li><li>✓ Bande passante illimitée</li><li>✓ Remplacement gratuit 24h</li>
              </ul>
              <Link href={`/dashboard/buy?months=${m}`} className={`mt-auto ${m === 3 ? "btn-primary" : "btn-ghost"}`}>Acheter</Link>
            </div>
          ))}
        </div>
        <p className="mt-3 text-center text-sm text-slate-400">Pack 3 IP : −11 % · Pack 5 IP et plus : −17 % · Option IP vierge 0 % Fraud Score : +{formatFcfa(surcharges.clean)} / IP / mois</p>
      </section>

      <section className="pb-16">
        <h2 className="mb-4 text-2xl font-bold">Questions fréquentes</h2>
        <div className="space-y-2">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 text-sm text-slate-300">{a}</p></details>
          ))}
        </div>
      </section>
    </div>
  );
}
