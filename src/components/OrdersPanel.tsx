"use client";

import Link from "next/link";
import { useState } from "react";
import { fold } from "@/lib/text";
import { ShowMore, useShowMore } from "./ShowMore";
import { StatusChip, type StatusTone } from "./OrderStatus";
import { Flag, Icon, IconBadge } from "./ui";

export type OrderRow = {
  id: string; number: string; date: string; code: string; place: string; product: string;
  ips: string[]; duration: string; amount: string; status: { label: string; tone: StatusTone };
};

export function OrdersPanel({ rows, active }: { rows: OrderRow[]; active: number }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(rows.length > 0);
  const needle = fold(q.replace("#", ""));
  const shown = needle ? rows.filter((r) => fold(`${r.number} ${r.place}`).includes(needle) || r.ips.some((ip) => ip.includes(q.trim()))) : rows;
  const expanded = open || !!needle;
  const more = useShowMore(shown, 20);

  return (
    <section className="space-y-6">
      <h2 className="section-title">Votre activité</h2>
      <label className="relative block w-full max-w-[348px]">
        <span className="sr-only">Rechercher</span>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher : numéro, IP, pays" className="input h-12 pr-11 text-base" />
        <Icon name="search" size={22} className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-muted" />
      </label>

      <div className="panel p-0 sm:p-0">
        <div className="flex min-h-14 flex-wrap items-center gap-3 px-5 py-4 sm:px-6">
          <span className={`size-1.5 rounded-full ${active ? "bg-emerald-500" : "bg-muted"}`} />
          <IconBadge name="bolt" size={40} />
          <span className="flex-1"><span className="section-title block">ISP statiques</span></span>
          <span className="pill">{active ? `${active} IP ${active > 1 ? "actives" : "active"}` : "Aucune IP active"}</span>
          <Link href="/dashboard/buy" className="btn-primary">Acheter</Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={expanded} aria-label={expanded ? "Replier" : "Déplier"} className="text-fg">
            <Icon name={expanded ? "up" : "down"} size={24} />
          </button>
        </div>

        {expanded && (
          <div className="border-t border-line px-5 pb-5 sm:px-6">
            {shown.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">{rows.length ? "Aucune commande ne correspond." : "Aucune commande pour l'instant."}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-[15px]">
                  <thead className="text-[13px] text-muted">
                    <tr className="[&>th]:px-3 [&>th]:py-3 [&>th]:font-medium">
                      <th>Numéro</th><th>Date</th><th>Localisation</th><th>IP</th><th>Durée</th><th>Montant</th><th>Statut</th><th />
                    </tr>
                  </thead>
                  <tbody>
                    {more.items.map((r) => (
                      <tr key={r.id} className="border-t border-line [&>td]:px-3 [&>td]:py-3">
                        <td className="font-mono text-[13px]">#{r.number}</td>
                        <td className="whitespace-nowrap">{r.date}</td>
                        <td><span className="inline-flex items-center gap-2 whitespace-nowrap"><Flag code={r.code} size="sm" />{r.place}</span></td>
                        <td className="font-mono text-[13px]">{r.ips.length ? r.ips.slice(0, 2).join(", ") + (r.ips.length > 2 ? ` +${r.ips.length - 2}` : "") : r.product}</td>
                        <td className="whitespace-nowrap">{r.duration}</td>
                        <td className="whitespace-nowrap">{r.amount}</td>
                        <td><StatusChip {...r.status} /></td>
                        <td className="text-right"><Link href={`/dashboard/orders/${r.id}`} className="link whitespace-nowrap text-sm">Détails</Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <ShowMore {...more} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
