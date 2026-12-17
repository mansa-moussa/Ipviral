"use client";

import { useActionState, useState } from "react";
import { checkoutAction } from "@/app/actions";
import type { Country, Plan } from "@/lib/catalog";
import { MAX_QTY } from "@/lib/catalog";
import { Flag } from "./ui";
import { cityPrice, cleanPrice, durationLabel, formatFcfa, planPrice, quote, type Prices } from "@/lib/pricing";

const PACKS = [1, 3, 5, 10];

export type BuyInit = { country: string; city: string; quantity: number; days: number; clean: boolean };

/** Page d'achat : configuration à gauche, récapitulatif fixe à droite (en bas sur mobile). */
export function OrderConfigurator({ countries, plans, prices, init }: { countries: Country[]; plans: Plan[]; prices: Prices; init: BuyInit }) {
  const [state, action, pending] = useActionState(checkoutAction, undefined);
  const [countryCode, setCountry] = useState(init.country);
  const [city, setCity] = useState(init.city);
  const [qty, setQty] = useState(init.quantity);
  const [days, setDays] = useState(init.days);
  const [clean, setClean] = useState(init.clean);
  const c = countries.find((x) => x.code === countryCode) ?? countries[0];
  const q = quote(qty, days, { city: !!city, clean }, prices);
  const soldOut = !c.inStock && !clean;

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <input type="hidden" name="country" value={c.code} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="quantity" value={qty} />
      <input type="hidden" name="days" value={days} />
      <input type="hidden" name="clean" value={clean ? "1" : ""} />

      <div className="space-y-4">
        <Step n={1} title="Durée et nombre d&apos;IP">
          <div role="tablist" aria-label="Durée" className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4">
            {plans.map((p) => (
              <button key={p.id} type="button" role="tab" aria-selected={days === p.days} onClick={() => setDays(p.days)}
                className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${days === p.days ? "bg-white text-brand shadow-sm" : "text-slate-600 hover:text-ink"}`}>
                {durationLabel(p.days)}
              </button>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
            {PACKS.map((n) => {
              const pq = quote(n, days, {}, prices);
              const off = Math.round((pq.discount / pq.subtotal) * 100);
              return (
                <button key={n} type="button" onClick={() => setQty(n)} aria-pressed={qty === n}
                  className={`relative rounded-xl border p-4 text-center transition ${qty === n ? "border-brand bg-brand-50 ring-1 ring-brand" : "border-slate-200 hover:border-slate-300"}`}>
                  {n === 5 && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-brand px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-white">Le plus choisi</span>}
                  <span className="block text-2xl font-bold">{n}</span>
                  <span className="block text-sm font-medium text-slate-600">IP</span>
                  <span className="mt-2 block text-[13px] text-slate-500">{formatFcfa(pq.perIp)} / IP</span>
                  <span className={`block h-4 text-xs font-semibold ${off ? "text-brand" : "text-transparent"}`}>{off ? `${off} % de remise` : "."}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-600">Autre quantité</span>
            <div className="inline-flex items-center rounded-[10px] border border-slate-300">
              <button type="button" aria-label="Moins" className="h-10 w-10 text-lg text-slate-600 hover:bg-slate-50" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
              <input type="number" min={1} max={MAX_QTY} value={qty} aria-label="Quantité" className="h-10 w-14 border-x border-slate-300 text-center text-[15px] outline-none"
                onChange={(e) => setQty(Math.min(MAX_QTY, Math.max(1, Math.round(+e.target.value) || 1)))} />
              <button type="button" aria-label="Plus" className="h-10 w-10 text-lg text-slate-600 hover:bg-slate-50" onClick={() => setQty(Math.min(MAX_QTY, qty + 1))}>+</button>
            </div>
            <span className="text-[13px] text-slate-500">jusqu&apos;à {MAX_QTY} IP par commande</span>
          </div>
        </Step>

        <Step n={2} title="Localisation">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cfg-country">Pays</label>
              <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-3.5 flex -translate-y-1/2"><Flag code={c.code} size="sm" /></span>
              <select id="cfg-country" className="input pl-11" value={c.code} onChange={(e) => { setCountry(e.target.value); setCity(""); }}>
                {countries.map((x) => <option key={x.code} value={x.code} disabled={!x.inStock && !clean}>{x.name}{x.inStock ? "" : " (rupture)"}</option>)}
              </select>
              </div>
            </div>
            <div>
              <label className="label" htmlFor="cfg-city">Ville</label>
              <select id="cfg-city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">Au hasard (inclus)</option>
                {c.cities.map((v) => <option key={v.name} value={v.name} disabled={!v.inStock && !clean}>{v.name}{v.inStock ? "" : " (rupture)"}</option>)}
              </select>
            </div>
          </div>
          <p className="mt-2.5 text-[13px] text-slate-500">Ville précise : +{formatFcfa(cityPrice(prices, days))} par IP pour {durationLabel(days)}. Stock en direct.</p>
        </Step>

        <Step n={3} title="Type d&apos;IP">
          <div className="grid gap-3 sm:grid-cols-2">
            <Choice active={!clean} onClick={() => setClean(false)} title="ISP statique" sub="Livraison en 2 minutes · remplacement 24 h" />
            <Choice active={clean} onClick={() => setClean(true)} title="ISP vierge, 0 % Fraud Score" sub={`+${formatFcfa(cleanPrice(prices, days))} par IP pour ${durationLabel(days)} · livraison sous 24 h`} />
          </div>
        </Step>

      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card space-y-4">
          <h2 className="text-lg font-semibold">Récapitulatif</h2>
          <div className="space-y-2">
            <Line k="Produit" v={clean ? "ISP vierge" : "ISP statique"} />
            <Line k="Localisation" v={`${city || "Ville au hasard"}, ${c.name}`} />
            <Line k="Quantité" v={`${qty} IP`} />
            <Line k="Durée" v={durationLabel(days)} />
            <Line k="Protocoles" v="HTTP et SOCKS5" />
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <Line k="Sous-total" v={formatFcfa(q.subtotal)} />
            {q.discount > 0 && <Line k="Remise volume" v={`moins ${formatFcfa(q.discount)}`} accent />}
            {q.cityFee > 0 && <Line k="Option ville" v={`+ ${formatFcfa(q.cityFee)}`} />}
            {q.cleanFee > 0 && <Line k="Option IP vierge" v={`+ ${formatFcfa(q.cleanFee)}`} />}
          </div>
          <div className="flex items-baseline justify-between border-t border-slate-200 pt-4">
            <span className="text-slate-500">Total</span>
            <span className="text-[28px] font-bold tracking-tight">{formatFcfa(q.total)}</span>
          </div>
          <button className="btn-primary w-full" disabled={pending || soldOut}>{soldOut ? "Pays en rupture" : pending ? "Redirection…" : `Payer ${formatFcfa(q.total)}`}</button>
          {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
          <p className="text-center text-xs text-slate-500">Orange Money · MTN MoMo · Wave · Moov · Airtel · Carte</p>
        </div>
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="mb-4 flex items-center gap-3 font-semibold">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-xl border p-4 text-left transition ${active ? "border-brand bg-brand-50 ring-1 ring-brand" : "border-slate-200 hover:border-slate-300"}`}>
      <span className="block text-[15px] font-semibold">{title}</span>
      <span className="mt-0.5 block text-[13px] text-slate-500">{sub}</span>
    </button>
  );
}

function Line({ k, v, accent }: { k: string; v: string; accent?: boolean }) {
  return <div className="flex justify-between gap-3 text-sm"><span className="text-slate-500">{k}</span><span className={`text-right ${accent ? "font-medium text-brand" : ""}`}>{v}</span></div>;
}
