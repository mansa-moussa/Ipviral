"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { cityPrice, durationLabel, formatFcfa, planPrice, type Prices } from "@/lib/pricing";
import { Combobox } from "./Combobox";
import type { ExplorerCountry } from "./CountryExplorer";
import { Globe } from "./Globe";

/** Accueil : le visiteur choisit un pays, le globe tourne jusqu'à lui et le prix s'affiche tout de suite. */
export function HomeHero({ countries, plans, prices }: { countries: ExplorerCountry[]; plans: number[]; prices: Prices }) {
  const [country, setCountry] = useState(countries[0].code);
  const [city, setCity] = useState("");
  const [days, setDays] = useState(plans.includes(30) ? 30 : plans[0]);
  const [touched, setTouched] = useState(false);
  const c = countries.find((x) => x.code === country)!;
  const price = planPrice(prices, days) + (city ? cityPrice(prices, days) : 0);
  const codes = useMemo(() => countries.map((x) => x.code), [countries]);
  const names = useMemo(() => Object.fromEntries(countries.map((x) => [x.code, x.name])), [countries]);
  const href = `/dashboard/buy?${new URLSearchParams({ country, days: String(days), ...(city ? { city } : {}) })}`;

  return (
    <section className="brushed overflow-hidden">
      <div className="mx-auto grid max-w-[1200px] items-center gap-x-10 gap-y-12 px-5 pt-12 pb-16 md:pt-16 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)] lg:pb-20">
        <div>
          <h1 className="hero-title">
            Publiez depuis l&apos;Afrique. <span className="glow">Visez les marchés qui paient.</span>
          </h1>
          <p className="mt-5 max-w-[500px] text-[17px] leading-7 text-slate-600">
            Une adresse IP fixe et dédiée dans le pays de votre audience, pour vos comptes TikTok et YouTube. Payée en Mobile Money, livrée en 2 minutes.
          </p>

          <div className="mt-8 panel">
            <div className="grid gap-4 sm:grid-cols-2">
              <Combobox label="Pays" options={countries.map((x) => ({ value: x.code, label: x.name, flag: x.code, stock: x.inStock }))}
                value={country} onChange={(v) => { setCountry(v); setCity(""); setTouched(true); }} placeholder="Choisir un pays" search="Rechercher un pays" empty="Aucun pays trouvé." />
              <Combobox key={country} label="Ville" options={[{ value: "", label: "Au hasard", note: "inclus" }, ...c.cities.map((v) => ({ value: v, label: v, stock: true }))]}
                value={city} onChange={(v) => { setCity(v); setTouched(true); }} placeholder="Au hasard" search="Rechercher une ville" empty="Aucune ville trouvée." />
            </div>
            <div role="group" aria-label="Durée" className="seg mt-4 !grid grid-cols-4 gap-1">
              {plans.map((d) => (
                <button key={d} type="button" aria-pressed={d === days} onClick={() => setDays(d)} className="!px-1">
                  {durationLabel(d)}
                </button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <p aria-live="polite"><span className="glow inline-block pb-1 text-[38px] leading-none font-bold tracking-[-0.05em]">{formatFcfa(price)}</span> <span className="text-[15px] text-slate-600">par IP</span></p>
              <Link href={href} className="btn-primary h-12 flex-1 px-7 text-base sm:flex-none">Commander</Link>
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:-mr-16 xl:-mr-28">
          <Globe codes={codes} focus={touched ? country : null} names={names} className="mx-auto w-full max-w-[420px] lg:max-w-none" />
        </div>
      </div>
    </section>
  );
}
