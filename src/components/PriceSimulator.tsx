"use client";

import Link from "next/link";
import { useState } from "react";
import { COUNTRIES, DURATIONS, MAX_QTY, type Duration } from "@/lib/catalog";
import { formatFcfa, quote } from "@/lib/pricing";

export function PriceSimulator() {
  const [country, setCountry] = useState<string>("US");
  const [qty, setQty] = useState(1);
  const [months, setMonths] = useState<Duration>(3);
  const q = quote(qty, months);

  return (
    <div className="card space-y-5">
      <div>
        <span className="label">Pays</span>
        <div className="grid grid-cols-5 gap-2">
          {COUNTRIES.map((c) => (
            <button key={c.code} type="button" onClick={() => setCountry(c.code)}
              className={`rounded-xl border py-2 text-2xl ${country === c.code ? "border-emerald-500 bg-emerald-500/10" : "border-slate-700"}`}
              aria-label={c.name} title={c.name}>
              {c.flag}
            </button>
          ))}
        </div>
      </div>

      <div>
        <span className="label">Nombre d&apos;IP : <b className="text-white">{qty}</b></span>
        <div className="flex items-center gap-3">
          <button type="button" className="btn-ghost w-11" onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
          <input type="range" min={1} max={MAX_QTY} value={qty} onChange={(e) => setQty(+e.target.value)} className="flex-1 accent-emerald-500" />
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

      <div className="rounded-xl bg-slate-950 p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-slate-400">Total</span>
          <span className="text-3xl font-bold">{formatFcfa(q.total)}</span>
        </div>
        {q.discount > 0 && <p className="text-right text-sm text-emerald-400 line-through decoration-slate-500"><span className="text-slate-500">{formatFcfa(q.subtotal)}</span></p>}
        <p className="text-right text-sm text-slate-400">soit {formatFcfa(q.perIpPerMonth)} / IP / mois</p>
      </div>

      <Link href={`/checkout?country=${country}&quantity=${qty}&months=${months}`} className="btn-primary w-full py-3.5 text-base">
        Commander — livraison en 2 min
      </Link>
      <p className="text-center text-xs text-slate-500">Orange Money · MTN MoMo · Wave · Moov · Airtel · Visa/Mastercard</p>
    </div>
  );
}
