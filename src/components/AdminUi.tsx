import Link from "next/link";
import { countryName } from "@/lib/countries";
import { Flag, Icon } from "./ui";

export const TONE = { ok: "tone-ok", warn: "tone-warn", bad: "tone-bad", off: "tone-off", info: "tone-info" };
export function Pill({ tone, children }: { tone: keyof typeof TONE; children: React.ReactNode }) {
  return <span className={`chip ${TONE[tone]}`}>{children}</span>;
}
export const where = (city: string | null, code: string) => <span className="inline-flex items-center gap-2"><Flag code={code} size="sm" />{city ? `${city}, ` : ""}{countryName(code)}</span>;

/** Un compte supprimé garde ses commandes, sans adresse. */
export const clientEmail = (email: string) => (email.endsWith("@compte.invalid") ? "Compte supprimé" : email);

export const PAGE_SIZE = 30;
export type ListParams = Promise<{ q?: string; page?: string; statut?: string }>;
export async function readList(sp: ListParams) {
  const { q, page, statut } = await sp;
  return { q: typeof q === "string" ? q.trim().slice(0, 100) : "", page: Math.min(10_000, Math.max(1, Math.floor(Number(page)) || 1)), statut: typeof statut === "string" ? statut : "" };
}

/** Recherche et filtre par statut : un simple formulaire GET, l'adresse de la page garde le résultat. */
export function ListFilter({ q, placeholder, statut, options }: { q: string; placeholder: string; statut?: string; options?: [string, string][] }) {
  return (
    <form className="flex flex-wrap gap-3">
      <label className="relative min-w-0 flex-[1_1_240px]">
        <span className="sr-only">{placeholder}</span>
        <input type="search" name="q" defaultValue={q} placeholder={placeholder} className="input pl-11" />
        <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
      </label>
      {options && (
        <select name="statut" defaultValue={statut} aria-label="Statut" className="input w-auto">
          <option value="">Tous les statuts</option>
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      )}
      <button className="btn-outline">Rechercher</button>
    </form>
  );
}

export function Pager({ path, page, total, q, statut }: { path: string; page: number; total: number; q: string; statut?: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const to = (n: number) => `${path}?${new URLSearchParams({ ...(q ? { q } : {}), ...(statut ? { statut } : {}), page: String(n) })}`;
  if (total === 0) return <p className="py-6 text-center text-sm text-muted">Aucun résultat.</p>;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
      <span>{total} au total, page {Math.min(page, pages)} sur {pages}</span>
      <span className="flex gap-2">
        {page > 1 && <Link href={to(page - 1)} className="btn-ghost btn-sm">Précédent</Link>}
        {page < pages && <Link href={to(page + 1)} className="btn-ghost btn-sm">Suivant</Link>}
      </span>
    </div>
  );
}

export function Section({ id, title, action, tone, children }: { id?: string; title: string; action?: React.ReactNode; tone?: "warn" | "error"; children: React.ReactNode }) {
  const ring = tone === "error" ? "ring-1 ring-red-500/60" : tone === "warn" ? "ring-1 ring-amber-500/60" : "";
  const heading = tone ? `text-[22px] leading-7 font-bold tracking-[-0.035em] ${tone === "error" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-300"}` : "section-title";
  return (
    <section id={id} className={`panel scroll-mt-24 space-y-4 ${ring}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className={heading}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Kpi({ k, v, s, warn }: { k: string; v: string; s?: string; warn?: boolean }) {
  return (
    <div className={`panel ${warn ? "ring-1 ring-amber-500/60" : ""}`}>
      <p className="text-sm text-muted">{k}</p>
      <p className="metal mt-1 text-[28px] leading-9 font-bold tracking-[-0.04em] whitespace-nowrap">{v}</p>
      {s && <p className="mt-1 text-xs text-muted">{s}</p>}
    </div>
  );
}

export function Table({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="table-clean [&_td]:whitespace-nowrap">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
