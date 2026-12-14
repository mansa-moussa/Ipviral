import Link from "next/link";
import { PriceSimulator } from "@/components/PriceSimulator";
import { ProofGallery } from "@/components/ProofGallery";
import { COUNTRIES } from "@/lib/catalog";
import { BASE_PRICE, formatFcfa } from "@/lib/pricing";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

const PAINS = [
  ["Alertes « connexion inhabituelle »", "Votre IP change à chaque connexion (4G, Wi-Fi, VPN) : la plateforme vous voit sauter d'un pays à l'autre."],
  ["VPN et IP partagées repérés", "Les IP de VPN et de datacenter sont connues et partagées par des milliers d'utilisateurs : elles attirent les vérifications."],
  ["Mauvaise localisation", "Vous visez un public en Allemagne, aux USA ou en France, mais votre connexion indique l'Afrique : votre contenu est montré au mauvais public."],
];

const SOLUTIONS = [
  ["🏠", "IP ISP résidentielle", "Attribuée par un vrai fournisseur d'accès (pas un datacenter) : vue comme une box internet classique."],
  ["🔒", "Dédiée et fixe", "Une IP rien que pour vous, la même à chaque connexion, pendant 1, 3 ou 6 mois."],
  ["📍", "Pays et ville au choix", "USA, France, Royaume-Uni, Canada, Allemagne, jusqu'à la ville : New York, Miami, Paris, Londres…"],
  ["💎", "Option IP vierge", "IP jamais utilisée, vérifiée à la main, 0 % Fraud Score : pour vos comptes les plus précieux."],
  ["🛡️", "Remplacement 24h", "IP refusée par votre plateforme ou localisation incorrecte ? Remplacement gratuit en 1 clic."],
  ["⚡", "Prête en 2 minutes", "Payez en Mobile Money, copiez vos identifiants dans votre téléphone ou votre navigateur."],
];

const USES = [
  ["🎵", "Créateurs TikTok", "Connectez votre compte depuis le pays de votre public cible, toujours avec la même IP, et voyez le fil « Pour toi » tel que le voit ce public."],
  ["▶️", "YouTubeurs", "Gérez votre chaîne depuis une IP fixe, vérifiez l'affichage de vos vidéos et de vos miniatures dans vos pays cibles."],
  ["👥", "Agences et community managers", "Une IP dédiée par compte client : chaque compte garde sa propre empreinte, sans croisement entre clients."],
];

const TOOLS = ["AdsPower", "Dolphin{anty}", "GoLogin", "Multilogin", "Shadowrocket (iPhone)", "Android"];

const FAQ = [
  ["Pourquoi un proxy ISP plutôt qu'un VPN ?", "Un VPN vous donne une IP de datacenter partagée par des milliers de personnes, souvent repérée. Un proxy ISP est une IP résidentielle, attribuée par un fournisseur d'accès, et dédiée à vous seul."],
  ["Comment l'utiliser sur mon téléphone ?", "Sur iPhone avec Shadowrocket, sur Android dans les réglages Wi-Fi (proxy manuel) ou avec une application proxy. Sur ordinateur, collez-la dans AdsPower, GoLogin, Dolphin ou Multilogin. Le format ip:port:user:pass se copie en 1 clic."],
  ["Puis-je choisir la ville ?", `Oui : ville au hasard incluse, ou ville précise en option. Si la géolocalisation ne correspond pas au pays ou à la ville commandés, nous remplaçons l'IP.`],
  ["Puis-je cibler l'Allemagne ou les USA depuis l'Afrique ?", "Oui, c'est notre spécialité : choisissez le pays (et la ville) de votre public, votre compte se connecte toujours depuis cette IP dédiée."],
  ["Mes comptes seront-ils protégés des blocages ?", "Des blocages liés à l'IP, oui : IP résidentielle, propre, dédiée et toujours la même. Le contenu et le comportement du compte restent, eux, sous votre responsabilité, comme sur toute plateforme."],
  ["HTTP ou SOCKS5 ? Bande passante ?", "Les deux protocoles sont inclus, la bande passante est illimitée."],
];

export default async function Home() {
  const surcharges = await getSurcharges();
  return (
    <div>
      <div className="relative overflow-hidden border-b border-slate-800">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(236,72,153,0.14),transparent_55%)]" />
        <section className="relative mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-2 md:py-16">
          <div className="space-y-6">
            <span className="inline-block rounded-full border border-pink-500/40 bg-pink-500/10 px-3 py-1 text-xs text-pink-200">Pour les créateurs TikTok & YouTube en Afrique</span>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
              Ciblez l&apos;<span className="bg-gradient-to-r from-emerald-400 to-pink-400 bg-clip-text text-transparent">Allemagne, les USA ou la France</span> depuis l&apos;Afrique.
            </h1>
            <p className="text-lg text-slate-300">
              Une IP résidentielle fixe et dédiée, localisée jusqu&apos;à la ville, pour que vos comptes TikTok et YouTube se connectent toujours depuis le pays de votre public. Fini les blocages et les alertes liés à votre IP. Dès <b>{formatFcfa(BASE_PRICE[6] / 6)}</b>/mois, payé en Mobile Money.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/dashboard/buy" className="btn-primary px-6 py-3 text-base">Choisir mon IP</Link>
              <a href="#pourquoi" className="btn-ghost px-6 py-3 text-base">Pourquoi une IP dédiée ?</a>
            </div>
            <ul className="grid grid-cols-2 gap-2 text-sm text-slate-300">
              <li>✓ 🇩🇪 🇺🇸 🇫🇷 🇬🇧 🇨🇦 jusqu&apos;à la ville</li><li>✓ 1 IP = 1 compte</li><li>✓ IP résidentielle fixe</li><li>✓ Remplacement 24h</li>
            </ul>
          </div>
          <div id="tarifs" className="scroll-mt-20"><PriceSimulator surcharges={surcharges} /></div>
        </section>
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <section className="pt-14">
          <figure className="card mx-auto max-w-3xl border-emerald-500/30 bg-gradient-to-r from-emerald-500/5 to-pink-500/5 p-6 md:p-8">
            <blockquote className="text-lg leading-relaxed md:text-xl">
              « Depuis l&apos;Afrique, mes comptes se faisaient bloquer et je n&apos;arrivais pas à toucher le public que je visais. Avec une IP allemande fixe et dédiée, j&apos;ai arrêté les blocages et ciblé l&apos;Allemagne. C&apos;est exactement ce qu&apos;IPviral vous vend aujourd&apos;hui. »
            </blockquote>
            <figcaption className="mt-4 text-sm text-slate-400">— Le fondateur d&apos;IPviral 🇩🇪</figcaption>
          </figure>
        </section>

        <section id="pourquoi" className="scroll-mt-20 py-14">
          <h2 className="mb-1 text-2xl font-bold md:text-3xl">Pourquoi vos comptes reçoivent des alertes</h2>
          <p className="mb-6 text-slate-400">Pour une plateforme, votre adresse IP fait partie de votre identité. Si elle bouge ou paraît suspecte, elle vous vérifie.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {PAINS.map(([t, d]) => (
              <div key={t} className="card border-red-500/20"><p className="font-semibold text-red-300">✕ {t}</p><p className="mt-2 text-sm text-slate-400">{d}</p></div>
            ))}
          </div>
        </section>

        <section className="pb-14">
          <h2 className="mb-6 text-2xl font-bold md:text-3xl">La solution IPviral</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SOLUTIONS.map(([i, t, d]) => (
              <div key={t} className="card"><div className="text-2xl">{i}</div><h3 className="mt-2 font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></div>
            ))}
          </div>
        </section>

        <section className="pb-14">
          <h2 className="mb-6 text-2xl font-bold md:text-3xl">Pour qui ?</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {USES.map(([i, t, d]) => (
              <div key={t} className="card bg-gradient-to-b from-slate-900 to-slate-900/40"><div className="text-3xl">{i}</div><h3 className="mt-2 text-lg font-semibold">{t}</h3><p className="mt-1 text-sm text-slate-400">{d}</p></div>
            ))}
          </div>
          <div className="mt-6">
            <p className="label">Fonctionne avec</p>
            <div className="flex flex-wrap gap-2">{TOOLS.map((t) => <span key={t} className="rounded-lg bg-slate-800 px-3 py-1 text-sm">{t}</span>)}</div>
          </div>
        </section>

        <ProofGallery />

        <section id="localisations" className="scroll-mt-20 pb-14">
          <h2 className="mb-1 text-2xl font-bold md:text-3xl">Localisations disponibles</h2>
          <p className="mb-6 text-sm text-slate-400">Ville au hasard incluse, ou ville précise (+{formatFcfa(surcharges.city)} / IP / mois). Localisation incorrecte = IP remplacée.</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {COUNTRIES.map((c) => (
              <Link key={c.code} href={`/dashboard/buy?country=${c.code}`} className="card block hover:border-emerald-500/60">
                <p className="text-3xl">{c.flag}</p>
                <p className="mt-1 font-semibold">{c.name}</p>
                <p className="mt-1 text-xs text-slate-400">{c.cities.join(" · ")}</p>
                <p className="mt-3 text-sm text-emerald-400">Choisir →</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="pb-14">
          <h2 className="mb-1 text-2xl font-bold md:text-3xl">Tarifs</h2>
          <p className="mb-6 text-sm text-slate-400">Prix par IP dédiée · HTTP & SOCKS5 · bande passante illimitée.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {([1, 3, 6] as const).map((m) => (
              <div key={m} className={`card flex flex-col ${m === 3 ? "border-emerald-500 shadow-[0_0_40px_-12px_rgba(16,185,129,0.5)]" : ""}`}>
                <p className="text-slate-400">{m === 1 ? "Découverte" : m === 3 ? "Créateur" : "Pro"} · {m} mois {m === 3 && <span className="text-emerald-400">· Le plus choisi</span>}</p>
                <p className="mt-2 text-3xl font-bold">{formatFcfa(BASE_PRICE[m])}</p>
                <p className="text-sm text-slate-400">{formatFcfa(BASE_PRICE[m] / m)} / mois{m > 1 && ` · économisez ${formatFcfa(BASE_PRICE[1] * m - BASE_PRICE[m])}`}</p>
                <ul className="my-4 space-y-1 text-sm text-slate-300">
                  <li>✓ IP résidentielle dédiée</li><li>✓ Même IP pendant {m} mois</li><li>✓ HTTP & SOCKS5 illimité</li><li>✓ Remplacement gratuit 24h</li>
                </ul>
                <Link href={`/dashboard/buy?months=${m}`} className={`mt-auto ${m === 3 ? "btn-primary" : "btn-ghost"}`}>Acheter</Link>
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-sm text-slate-400">Pack 3 IP : −11 % · 5 IP et plus : −17 % · IP vierge 0 % Fraud Score : +{formatFcfa(surcharges.clean)} / IP / mois</p>
        </section>

        <section className="pb-16">
          <h2 className="mb-4 text-2xl font-bold md:text-3xl">Questions fréquentes</h2>
          <div className="space-y-2">
            {FAQ.map(([q, a]) => (
              <details key={q} className="card"><summary className="cursor-pointer font-semibold">{q}</summary><p className="mt-2 text-sm text-slate-300">{a}</p></details>
            ))}
          </div>
        </section>

        <section className="mb-16 rounded-3xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 to-pink-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold md:text-3xl">Votre IP dédiée, prête dans 2 minutes</h2>
          <p className="mt-2 text-slate-300">Orange Money · MTN MoMo · Wave · Moov · Airtel · Carte bancaire</p>
          <Link href="/dashboard/buy" className="btn-primary mt-6 px-8 py-3 text-base">Choisir mon IP</Link>
        </section>
      </div>
    </div>
  );
}
