"use client";

import Link from "next/link";
import { useState } from "react";
import { StatusChip, type StatusTone } from "./OrderStatus";
import { Flag, Icon } from "./ui";

export type OrderRow = {
  id: string; number: string; date: string; code: string; place: string; product: string;
  ips: string[]; duration: string; amount: string; status: { label: string; tone: StatusTone };
};

export function OrdersPanel({ rows, active }: { rows: OrderRow[]; active: number }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(rows.length > 0);
  const needle = q.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => r.number.toLowerCase().includes(needle) || r.ips.some((ip) => ip.includes(needle))) : rows;
  const expanded = open || !!needle;

  return (
    <section className="space-y-6">
      <h2 className="section-title">Votre activité</h2>
      <label className="relative block w-full max-w-[348px]">
        <span className="sr-only">Rechercher</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher par numéro ou IP" className="input h-12 pr-11 text-base" />
        <Icon name="search" size={22} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
      </label>

      <div className="rounded-xl bg-surface">
        <div className="flex min-h-14 flex-wrap items-center gap-3 px-5 py-3">
          <span className={`size-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-muted"}`} />
          <span className="inline-flex size-10 items-center justify-center rounded-full bg-cta/15 text-accent"><Icon name="bolt" size={20} /></span>
          <span className="flex-1 font-semibold">ISP statiques</span>
          <span className="pill">{active ? `${active} IP ${active > 1 ? "actives" : "active"}` : "Aucune IP active"}</span>
          <Link href="/dashboard/buy" className="btn-primary btn-sm w-[132px]">Acheter</Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={expanded} aria-label={expanded ? "Replier" : "Déplier"} className="text-fg">
            <Icon name={expanded ? "up" : "down"} size={24} />
          </button>
        </div>

        {expanded && (
          <div className="border-t border-line px-5 pb-5">
            {shown.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">{rows.length ? "Aucune commande ne correspond." : "Aucune commande pour l'instant."}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead className="text-xs text-muted">
                    <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:font-medium">
                      <th>Numéro</th><th>Date</th><th>Localisation</th><th>IP</th><th>Durée</th><th>Montant</th><th>Statut</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((r) => (
                      <tr key={r.id} className="border-t border-line [&>td]:px-3 [&>td]:py-3">
                        <td className="font-mono text-xs">#{r.number}</td>
                        <td className="whitespace-nowrap">{r.date}</td>
                        <td><span className="inline-flex items-center gap-2 whitespace-nowrap"><Flag code={r.code} size="sm" />{r.place}</span></td>
                        <td className="font-mono text-xs">{r.ips.length ? r.ips.slice(0, 2).join(", ") + (r.ips.length > 2 ? ` +${r.ips.length - 2}` : "") : r.product}</td>
                        <td className="whitespace-nowrap">{r.duration}</td>
                        <td className="whitespace-nowrap">{r.amount}</td>
                        <td><StatusChip {...r.status} /></td>
                        <td className="text-right"><Link href={`/dashboard/orders/${r.id}`} className="link whitespace-nowrap text-sm">Détails</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
