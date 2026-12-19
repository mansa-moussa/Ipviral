"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { fold, matchRank, plural } from "@/lib/text";
import { Globe } from "./Globe";
import { Flag, Icon, Stock } from "./ui";

export type ExplorerCountry = { code: string; name: string; inStock: boolean; cities: string[] };

const buy = (country: string, city?: string) => `/dashboard/buy?${new URLSearchParams(city ? { country, city } : { country })}`;

/** Pays et villes : une recherche commune, les villes se déplient pays par pays, le globe montre le pays ouvert. */
export function CountryExplorer({ countries }: { countries: ExplorerCountry[] }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const needle = fold(useDeferredValue(q));

  const rows = useMemo(() => {
    if (!needle) return countries.map((c) => ({ c, hits: null as string[] | null }));
    return countries.flatMap((c) => {
      const byName = matchRank(c.name, needle);
      if (byName === 0 || byName === 1) return [{ c, hits: null as string[] | null }];
      const hits = c.cities.filter((v) => matchRank(v, needle) >= 0 && matchRank(v, needle) < 2);
      return hits.length ? [{ c, hits }] : [];
    });
  }, [countries, needle]);

  const names = useMemo(() => Object.fromEntries(countries.map((c) => [c.code, c.name])), [countries]);
  const codes = useMemo(() => countries.filter((c) => c.inStock).map((c) => c.code), [countries]);
  const focus = open ?? (needle && rows.length && rows.length <= 3 ? rows[0].c.code : null);

  return (
    <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_440px]">
      <div className="min-w-0">
        <label className="relative block">
          <span className="sr-only">Rechercher un pays ou une ville</span>
          <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setOpen(null); }} placeholder="Rechercher un pays ou une ville" autoComplete="off" className="input h-14 rounded-xl pl-12 text-base" />
          <Icon name="search" size={22} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
        </label>

        <ul className="panel mt-5 !py-1" aria-live="polite">
          {rows.length === 0 && <li className="py-10 text-center text-slate-600">Rien ne correspond à « {q} ». Essayez le nom du pays.</li>}
          {rows.map(({ c, hits }) => {
            const expanded = open === c.code || !!hits;
            const cities = hits ?? c.cities;
            return (
              <li key={c.code} className="border-b border-line last:border-0">
                <div className="flex items-center gap-3 py-3.5">
                  <button type="button" disabled={!c.inStock || !c.cities.length || !!hits} aria-expanded={expanded} onClick={() => setOpen(open === c.code ? null : c.code)}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-4 text-left disabled:cursor-default">
                    <Flag code={c.code} size="lg" dim={!c.inStock} />
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[17px] font-semibold ${c.inStock ? "" : "text-slate-500"}`}>{c.name}</span>
                      <span className="flex flex-wrap items-center gap-x-2.5 text-sm text-slate-600"><Stock on={c.inStock} className="sm:hidden" />{!c.inStock ? "" : c.cities.length ? plural(c.cities.length, "ville") : "Ville au hasard"}</span>
                    </span>
                    <Stock on={c.inStock} className="max-sm:hidden" />
                    {c.inStock && c.cities.length > 0 && !hits && <Icon name={expanded ? "up" : "down"} size={22} className="shrink-0 text-slate-500" />}
                  </button>
                  {c.inStock && <Link href={buy(c.code)} className="btn-ghost shrink-0" aria-label={`Acheter une IP, ${c.name}`}>Acheter</Link>}
                </div>
                {expanded && c.inStock && <Cities code={c.code} cities={cities} filter={!hits && cities.length > 24} />}
              </li>
            );
          })}
        </ul>
      </div>

      <div className="sticky top-24 hidden lg:block">
        <Globe codes={codes} focus={focus} names={names} className="w-full" />
      </div>
    </div>
  );
}

function Cities({ code, cities, filter }: { code: string; cities: string[]; filter: boolean }) {
  const [q, setQ] = useState("");
  const needle = fold(q);
  const shown = needle ? cities.filter((c) => matchRank(c, needle) >= 0) : cities;
  return (
    <div className="pb-5">
      {filter && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Filtrer les ${cities.length} villes`} aria-label="Filtrer les villes" className="input mb-2 max-w-xs" />}
      <ul className="grid max-h-72 gap-x-6 overflow-y-auto overscroll-contain sm:grid-cols-2">
        {shown.map((v) => (
          <li key={v}><Link href={buy(code, v)} className="flex items-center gap-2 rounded-lg px-2 py-2 text-[15px] text-slate-700 hover:bg-raised hover:text-brand"><span className="min-w-0 flex-1 truncate">{v}</span><Stock /></Link></li>
        ))}
      </ul>
      {shown.length === 0 && <p className="py-2 text-sm text-slate-600">Aucune ville trouvée.</p>}
    </div>
  );
}
