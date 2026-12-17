import Link from "next/link";

/** Logo texte, fidèle au logo fourni : « IP » gras en bleu, « VIRAL » fin en bleu nuit. */
export function Logo({ className = "text-[22px]", href = "/" }: { className?: string; href?: string }) {
  return (
    <Link href={href} aria-label="IPviral, accueil" className={`leading-none tracking-[0.02em] ${className}`}>
      <b className="font-extrabold text-brand">IP</b>
      <span className="font-normal text-fg">VIRAL</span>
    </Link>
  );
}

export type IconName = "check" | "arrow" | "grid" | "plus" | "list" | "server" | "copy" | "download" | "refresh" | "alert" | "back" | "shield" | "clock" | "globe" | "user" | "logout" | "settings"
  | "home" | "orders" | "pin" | "info" | "search" | "down" | "up" | "external" | "bolt" | "moon" | "sun" | "menu" | "close";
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
  home: "M3 9.2 10 3l7 6.2V17h-4.5v-4.5h-5V17H3z",
  orders: "M7.5 5.5H17M7.5 10H17M7.5 14.5H17M3.5 5.5h.01M3.5 10h.01M3.5 14.5h.01",
  pin: "M10 17.5s5.5-5 5.5-9a5.5 5.5 0 0 0-11 0c0 4 5.5 9 5.5 9zM10 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  info: "M10 2.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15zM10 9v5M10 6.5h.01",
  search: "M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11zM13 13l3.5 3.5",
  down: "M5.5 8 10 12.5 14.5 8",
  up: "M5.5 12.5 10 8l4.5 4.5",
  external: "M8.5 4.5h-4v11h11v-4M11.5 3.5h5v5M16.5 3.5 9.5 10.5",
  bolt: "M11 2.5 4.5 11H10l-1 6.5L15.5 9H10z",
  moon: "M16.5 12.5A6.5 6.5 0 0 1 7.5 3.5a6.5 6.5 0 1 0 9 9z",
  sun: "M10 6.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM10 2v1.5M10 16.5V18M2 10h1.5M16.5 10H18M4.3 4.3l1.1 1.1M14.6 14.6l1.1 1.1M4.3 15.7l1.1-1.1M14.6 5.4l1.1-1.1",
  menu: "M3.5 5.5h13M3.5 10h13M3.5 14.5h13",
  close: "M5 5l10 10M15 5 5 15",
};

export function Icon({ name, size = 18, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden className={className}>
      <path d={PATHS[name]} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn" | "error" | "ok"; children: React.ReactNode }) {
  const cls = {
    info: "border-accent bg-cta/10 text-accent",
    warn: "border-amber-500/60 bg-amber-500/10 text-amber-800 dark:text-amber-300",
    error: "border-red-500/60 bg-red-500/10 text-red-700 dark:text-red-400",
    ok: "border-emerald-500/60 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  }[tone];
  return <div className={`flex items-start gap-3 rounded-lg border px-4 py-2.5 text-sm ${cls}`}><Icon name="info" size={18} className="mt-px shrink-0" /><div className="min-w-0">{children}</div></div>;
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="page-title">{title}</h1>
        {sub && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

/** Lien discret avec flèche « ouvrir », comme les liens d'aide en haut à droite des pages IPRoyal. */
export function HelpLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1.5 text-sm font-medium text-fg hover:text-accent">
      {children}<Icon name="external" size={16} />
    </Link>
  );
}

/** Pastille ronde d'icône des cartes produit. */
export function IconBadge({ name, size = 40 }: { name: IconName; size?: number }) {
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full bg-cta/15 text-accent" style={{ width: size, height: size }}>
      <Icon name={name} size={Math.round(size * 0.5)} />
    </span>
  );
}

/** Drapeau SVG (bibliothèque flag-icons). Codes non ISO (pays sans code connu) : globe neutre. */
export function Flag({ code, size = "md", dim = false }: { code: string; size?: "sm" | "md" | "lg"; dim?: boolean }) {
  const cc = code.slice(0, 2).toLowerCase();
  const box = { sm: "h-3.5 w-5", md: "h-5 w-7", lg: "h-6 w-8" }[size];
  if (!/^[a-z]{2}$/.test(cc) || code.length !== 2) {
    return <span className={`inline-flex ${box} items-center justify-center rounded-[3px] bg-raised text-muted`}><Icon name="globe" size={12} /></span>;
  }
  return <span aria-hidden className={`fi fi-${cc} ${box} shrink-0 rounded-[3px] !bg-cover shadow-[0_0_0_1px_rgba(15,23,42,.08)] ${dim ? "opacity-40 grayscale" : ""}`} />;
}
