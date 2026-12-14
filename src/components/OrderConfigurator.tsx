"use client";

import { useActionState, useState } from "react";
import { checkoutAction } from "@/app/actions";
import { COUNTRIES, DURATIONS, MAX_QTY, type Duration } from "@/lib/catalog";
import { formatFcfa, quote, type Surcharges } from "@/lib/pricing";

type Init = { country: string; city: string; quantity: number; months: Duration; clean: boolean };

/** Page d'achat : configuration à gauche, récapitulatif fixe à droite (en bas sur mobile). */
export function OrderConfigurator({ surcharges, init }: { surcharges: Surcharges; init: Init }) {
  const [state, action, pending] = useActionState(checkoutAction, undefined);
  const [countryCode, setCountry] = useState(init.country);
  const [city, setCity] = useState(init.city);
  const [qty, setQty] = useState(init.quantity);
  const [months, setMonths] = useState<Duration>(init.months);
  const [clean, setClean] = useState(init.clean);
  const c = COUNTRIES.find((x) => x.code === countryCode)!;
  const q = quote(qty, months, { city: !!city, clean }, surcharges);

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <input type="hidden" name="country" value={countryCode} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="quantity" value={qty} />
      <input type="hidden" name="months" value={months} />
      <input type="hidden" name="clean" value={clean ? "1" : ""} />

      <div className="space-y-4">
        <Step n={1} title="Type de proxy">
          <div className="grid gap-2 sm:grid-cols-2">
            <Choice active={!clean} onClick={() => setClean(false)} title="ISP statique" sub="Livraison en 2 min · remplacement 24h" />
            <Choice active={clean} onClick={() => setClean(true)} title="ISP vierge 💎 0 % Fraud Score" sub={`+${formatFcfa(surcharges.clean)} / IP / mois · livraison sous 24h`} />
          </div>
        </Step>

        <Step n={2} title="Localisation">
          <label className="label" htmlFor="cfg-country">Pays</label>
          <select id="cfg-country" className="input" value={countryCode} onChange={(e) => { setCountry(e.target.value); setCity(""); }}>
            {COUNTRIES.map((x) => <option key={x.code} value={x.code}>{x.flag} {x.name}</option>)}
          </select>
          <label className="label mt-3" htmlFor="cfg-city">Ville</label>
          <select id="cfg-city" className="input" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">Au hasard (inclus)</option>
            {c.cities.map((v) => <option key={v} value={v}>{v} (+{formatFcfa(surcharges.city)} / IP / mois)</option>)}
          </select>
        </Step>

        <Step n={3} title="Quantité">
          <div className="flex items-center gap-3">
            <button type="button" className="btn-ghost w-11" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
            <input type="number" min={1} max={MAX_QTY} value={qty} aria-label="Quantité" className="input w-20 text-center"
              onChange={(e) => setQty(Math.min(MAX_QTY, Math.max(1, Math.round(+e.target.value) || 1)))} />
            <button type="button" className="btn-ghost w-11" onClick={() => setQty(Math.min(MAX_QTY, qty + 1))}>+</button>
            <span className="text-xs text-slate-400">−11 % dès 3 IP · −17 % dès 5 IP</span>
          </div>
        </Step>

        <Step n={4} title="Durée">
          <div className="grid grid-cols-3 gap-2">
            {DURATIONS.map((d) => (
              <Choice key={d} active={months === d} onClick={() => setMonths(d)} title={`${d} mois`}
                sub={d === 1 ? "Standard" : d === 3 ? "−17 % · Populaire" : "−25 % · Pro"} />
            ))}
          </div>
        </Step>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card space-y-3">
          <h2 className="font-semibold">Récapitulatif</h2>
          <Line k="Produit" v={clean ? "ISP vierge" : "ISP statique"} />
          <Line k="Localisation" v={`${c.flag} ${city || "Au hasard"}`} />
          <Line k="Quantité" v={`${qty} IP`} />
          <Line k="Durée" v={`${months} mois`} />
          <Line k="Protocoles" v="HTTP & SOCKS5" />
          <div className="space-y-1 border-t border-slate-800 pt-3 text-sm">
            <Line k="Sous-total" v={formatFcfa(q.subtotal)} />
            {q.discount > 0 && <Line k="Remise volume" v={`− ${formatFcfa(q.discount)}`} green />}
            {q.cityFee > 0 && <Line k="Option ville" v={`+ ${formatFcfa(q.cityFee)}`} />}
            {q.cleanFee > 0 && <Line k="Option IP vierge" v={`+ ${formatFcfa(q.cleanFee)}`} />}
          </div>
          <div className="flex items-baseline justify-between border-t border-slate-800 pt-3">
            <span className="text-slate-400">Total</span><span className="text-2xl font-bold">{formatFcfa(q.total)}</span>
          </div>
          <button className="btn-primary w-full py-3" disabled={pending}>{pending ? "Redirection…" : `Payer ${formatFcfa(q.total)}`}</button>
          {state?.error && <p className="rounded-lg bg-red-500/10 p-2 text-sm text-red-300">{state.error}</p>}
          <p className="text-center text-xs text-slate-500">Orange Money · MTN MoMo · Wave · Moov · Airtel · Carte</p>
        </div>
      </aside>
    </form>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card">
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-xs text-slate-950">{n}</span>{title}</h2>
      {children}
    </section>
  );
}

function Choice({ active, onClick, title, sub }: { active: boolean; onClick: () => void; title: string; sub: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={`rounded-xl border p-3 text-left ${active ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700 hover:border-slate-500"}`}>
      <span className="block text-sm font-semibold">{title}</span>
      <span className="block text-xs text-slate-400">{sub}</span>
    </button>
  );
}

function Line({ k, v, green }: { k: string; v: string; green?: boolean }) {
  return <div className={`flex justify-between gap-3 text-sm ${green ? "text-emerald-400" : ""}`}><span className="text-slate-400">{k}</span><span className="text-right">{v}</span></div>;
}
