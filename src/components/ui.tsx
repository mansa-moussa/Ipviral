import Link from "next/link";

/** Logo texte, fidèle au logo fourni : « IP » gras en bleu, « VIRAL » fin en bleu nuit. */
export function Logo({ className = "text-[22px]", href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} aria-label="IPviral, accueil" className={`leading-none tracking-[0.02em] ${className}`}>
      <b className="font-extrabold text-brand">IP</b>
      <span className="font-normal text-ink">VIRAL</span>
    </Link>
  );
}

type IconName = "check" | "arrow" | "grid" | "plus" | "list" | "server" | "copy" | "download" | "refresh" | "alert" | "back" | "shield" | "clock" | "globe" | "user" | "logout" | "settings";
const PATHS: Record<IconName, string> = {
  check: "M4 10.5l3.5 3.5L16 5.5",
  arrow: "M5 10h10m-4-4 4 4-4 4",
  back: "M15 10H5m4-4-4 4 4 4",
  grid: "M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z",
  plus: "M10 4v12M4 10h12",
  list: "M4 5.5h12M4 10h12M4 14.5h12",
  server: "M3.5 4.5h13v4h-13zM3.5 11.5h13v4h-13zM6.5 6.5h.01M6.5 13.5h.01",
  copy: "M7 7h9v9H7zM4 13V4h9",
  download: "M10 3.5v9m-4-4 4 4 4-4M4 16.5h12",
  refresh: "M16 10a6 6 0 1 1-1.8-4.3M16 4v3.5h-3.5",
  alert: "M10 3 2.5 16.5h15zM10 8v4M10 14.2v.1",
  shield: "M10 2.5 4 5v4.5c0 4 2.6 6.9 6 8 3.4-1.1 6-4 6-8V5z",
  clock: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM10 6v4l2.5 2",
  user: "M10 10a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3.5 17c.8-3 3.4-4.5 6.5-4.5s5.7 1.5 6.5 4.5",
  logout: "M8 4H4.5v12H8M12 6.5 15.5 10 12 13.5M15.5 10H7.5",
  settings: "M10 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4",
  globe: "M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM3 10h14M10 3c2 2.2 2.8 4.6 2.8 7s-.8 4.8-2.8 7c-2-2.2-2.8-4.6-2.8-7S8 5.2 10 3z",
};

export function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden className={className}>
      <path d={PATHS[name]} stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: React.ReactNode }) {
  const cls = {
    info: "border-brand/20 bg-brand-50 text-ink",
    warn: "border-amber-200 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-800",
    ok: "border-emerald-200 bg-emerald-50 text-emerald-900",
  }[tone];
  return <div className={`rounded-xl border px-4 py-3 text-sm ${cls}`}>{children}</div>;
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-sm text-slate-500">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Drapeau SVG (bibliothèque flag-icons). Codes non ISO (pays sans code connu) : globe neutre. */
export function Flag({ code, size = "md", dim = false }: { code: string; size?: "sm" | "md" | "lg"; dim?: boolean }) {
  const cc = code.slice(0, 2).toLowerCase();
  const box = { sm: "h-3.5 w-5", md: "h-5 w-7", lg: "h-6 w-8" }[size];
  if (!/^[a-z]{2}$/.test(cc) || code.length !== 2) {
    return <span className={`inline-flex ${box} items-center justify-center rounded-[3px] bg-slate-100 text-slate-400`}><Icon name="globe" size={12} /></span>;
  }
  return <span aria-hidden className={`fi fi-${cc} ${box} shrink-0 rounded-[3px] !bg-cover shadow-[0_0_0_1px_rgba(15,23,42,.08)] ${dim ? "opacity-40 grayscale" : ""}`} />;
}
