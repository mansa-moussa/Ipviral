"use client";

import Link from "next/link";
import { useState } from "react";
import { COUNTRIES, DURATIONS, MAX_QTY, type Duration } from "@/lib/catalog";
import { formatFcfa, quote, type Surcharges } from "@/lib/pricing";

export function PriceSimulator({ surcharges }: { surcharges: Surcharges }) {
  const [countryCode, setCountry] = useState<string>("US");
  const [city, setCity] = useState<string>("");
  const [clean, setClean] = useState(false);
  const [qty, setQty] = useState(1);
  const [months, setMonths] = useState<Duration>(3);
  const q = quote(qty, months, { city: !!city, clean }, surcharges);
  const c = COUNTRIES.find((x) => x.code === countryCode)!;
  const href = `/dashboard/buy?${new URLSearchParams({ country: countryCode, quantity: String(qty), months: String(months), ...(city ? { city } : {}), ...(clean ? { clean: "1" } : {}) })}`;

  return (
    <div className="card space-y-5">
      <div>
        <span className="label">Pays</span>
        <div className="grid grid-cols-5 gap-2">
          {COUNTRIES.map((x) => (
            <button key={x.code} type="button" onClick={() => { setCountry(x.code); setCity(""); }}
              className={`rounded-xl border py-2 text-2xl ${countryCode === x.code ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700"}`}
              aria-label={x.name} title={x.name}>
              {x.flag}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Ville <span className="normal-case text-slate-500">({c.name})</span></span>
        <div className="flex flex-wrap gap-2">
          <Chip active={!city} onClick={() => setCity("")}>Au hasard <span className="text-emerald-400">· inclus</span></Chip>
          {c.cities.map((v) => <Chip key={v} active={city === v} onClick={() => setCity(v)}>{v}</Chip>)}
        </div>
        <p className="mt-1 text-xs text-slate-400">Ville précise : +{formatFcfa(surcharges.city)} / IP / mois.</p>
      </div>

      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${clean ? "border-amber-400 bg-amber-400/10" : "border-slate-700"}`}>
        <input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} className="mt-1 accent-amber-400" />
        <span className="text-sm">
          <b>IP vierge 0 % Fraud Score</b> <span className="text-amber-300">+{formatFcfa(surcharges.clean)} / IP / mois</span>
          <br /><span className="text-xs text-slate-400">IP jamais utilisée, vérifiée à la main par notre équipe. Livraison sous 24h.</span>
        </span>
      </label>

      <div>
        <span className="label">Nombre d&apos;IP : <b className="text-white">{qty}</b></span>
        <div className="flex items-center gap-3">
          <button type="button" className="btn-ghost w-11" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
          <input type="range" min={1} max={MAX_QTY} value={qty} onChange={(e) => setQty(+e.target.value)} className="flex-1 accent-emerald-500" aria-label="Nombre d'IP" />
          <button type="button" className="btn-ghost w-11" onClick={() => setQty(Math.min(MAX_QTY, qty + 1))}>+</button>
        </div>
        <p className="mt-1 text-xs text-slate-400">Remise automatique dès 3 IP (−11 %) et 5 IP (−17 %).</p>
      </div>

      <div>
        <span className="label">Durée</span>
        <div className="grid grid-cols-3 gap-2">
          {DURATIONS.map((d) => (
            <button key={d} type="button" onClick={() => setMonths(d)}
              className={`relative rounded-xl border py-3 text-sm font-semibold ${months === d ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700"}`}>
              {d} mois
              {d === 3 && <span className="absolute -top-2 left-1/2 -translate-x-1/2 rounded-full bg-emerald-500 px-2 text-[10px] text-slate-950">Recommandé</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1 rounded-xl bg-slate-950 p-4 text-sm">
        <Line k={`${qty} IP × ${months} mois`} v={formatFcfa(q.subtotal)} />
        {q.discount > 0 && <Line k="Remise volume" v={`− ${formatFcfa(q.discount)}`} green />}
        {q.cityFee > 0 && <Line k={`Option ville (${city})`} v={`+ ${formatFcfa(q.cityFee)}`} />}
        {q.cleanFee > 0 && <Line k="Option IP vierge" v={`+ ${formatFcfa(q.cleanFee)}`} />}
        <div className="flex items-baseline justify-between border-t border-slate-800 pt-2">
          <span className="text-slate-400">Total</span>
          <span className="text-3xl font-bold">{formatFcfa(q.total)}</span>
        </div>
        <p className="text-right text-slate-400">soit {formatFcfa(q.perIpPerMonth)} / IP / mois</p>
      </div>

      <Link href={href} className="btn-primary w-full py-3.5 text-base">
        Commander — {clean ? "livraison sous 24h" : "livraison en 2 min"}
      </Link>
      <p className="text-center text-xs text-slate-500">Orange Money · MTN MoMo · Wave · Moov · Airtel · Visa/Mastercard</p>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-full border px-3 py-1.5 text-sm ${active ? "border-emerald-500 bg-emerald-500/10 text-white" : "border-slate-700 text-slate-300"}`}>
      {children}
    </button>
  );
}

function Line({ k, v, green }: { k: string; v: string; green?: boolean }) {
  return <div className={`flex justify-between ${green ? "text-emerald-400" : "text-slate-300"}`}><span>{k}</span><span>{v}</span></div>;
}
