"use client";

import { useEffect, useState } from "react";
import { renewAction, replaceAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";
import { Flag, Icon } from "./ui";

export type ProxyRow = {
  id: string; code: string; country: string; ip: string; httpPort: number; socksPort: number;
  username: string; password: string; expiresAt: string; status: "ACTIVE" | "EXPIRED" | "SUSPENDED";
  daysLeft: number; replaceable: boolean; replaceUntil: string | null; isVip: boolean; renewable: boolean;
  city: string | null; manual: boolean; renewOptions: { days: number; label: string; price: string }[];
};

const FORMATS = {
  colon: { label: "ip:port:user:pass", fmt: (ip: string, port: number, u: string, pw: string) => `${ip}:${port}:${u}:${pw}` },
  at: { label: "user:pass@ip:port", fmt: (ip: string, port: number, u: string, pw: string) => `${u}:${pw}@${ip}:${port}` },
  url: { label: "protocole://user:pass@ip:port", fmt: null },
  ipport: { label: "ip:port (sans identifiants)", fmt: (ip: string, port: number) => `${ip}:${port}` },
} as const;
type Format = keyof typeof FORMATS;

export function ProxyList({ proxies }: { proxies: ProxyRow[] }) {
  const [proto, setProto] = useState<"http" | "socks5">("http");
  const [format, setFormat] = useState<Format>("colon");
  const [copied, setCopied] = useState<string | null>(null);
  const [open, setOpen] = useState<{ id: string; kind: "renew" | "replace" } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(proxies.length === 1 ? proxies[0].id : null);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"" | ProxyRow["status"]>("");

  // Lien direct vers une IP (#id) : on la déplie.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id && proxies.some((p) => p.id === id)) setExpanded(id);
  }, [proxies]);

  const line = (p: ProxyRow) => {
    const port = proto === "http" ? p.httpPort : p.socksPort;
    if (format === "url") return `${proto}://${p.username}:${p.password}@${p.ip}:${port}`;
    return FORMATS[format].fmt!(p.ip, port, p.username, p.password);
  };
  const active = proxies.filter((p) => p.status === "ACTIVE");
  const needle = q.trim().toLowerCase();
  const shown = proxies.filter((p) => (!status || p.status === status) && (!needle || p.ip.includes(needle) || `${p.city ?? ""} ${p.country}`.toLowerCase().includes(needle)));
  const download = () => {
    const blob = new Blob([active.map(line).join("\n") + "\n"], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `proxies-${proto}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const copy = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(null), 1500);
  };
  const toggle = (id: string, kind: "renew" | "replace") => setOpen(open?.id === id && open.kind === kind ? null : { id, kind });

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Rechercher par IP ou par pays</span>
          <span className="relative block">
            <input value={q} onChange={(e) => setQ(e.target.value)} className="input pr-10" />
            <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-muted" />
          </span>
        </label>
        <label className="block">
          <span className="label">Statut</span>
          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="input">
            <option value="">Tous</option><option value="ACTIVE">Actives</option><option value="EXPIRED">Expirées</option><option value="SUSPENDED">Suspendues</option>
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div role="tablist" aria-label="Protocole" className="inline-flex rounded-full bg-page p-1">
          {(["http", "socks5"] as const).map((p) => (
            <button key={p} type="button" role="tab" aria-selected={proto === p} onClick={() => setProto(p)}
              className={`h-8 rounded-full px-3 text-sm ${proto === p ? "bg-cta text-white" : "text-muted hover:text-fg"}`}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
        <select value={format} onChange={(e) => setFormat(e.target.value as Format)} aria-label="Format" className="input w-auto">
          {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
        {active.length > 0 && (
          <div className="flex gap-2 sm:ml-auto">
            <button type="button" className="btn-outline" onClick={() => copy("all", active.map(line).join("\n"))}><Icon name="copy" size={16} />{copied === "all" ? "Copié" : `Copier tout (${active.length})`}</button>
            <button type="button" className="btn-outline" onClick={download}><Icon name="download" size={16} />.txt</button>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-line">
        <div className="hidden grid-cols-[1.4fr_1.6fr_1fr_1fr_24px] gap-4 bg-raised px-4 py-3 text-xs font-medium text-muted md:grid">
          <span>IP</span><span>Localisation</span><span>Expire le</span><span>Statut</span><span />
        </div>
        {shown.length === 0 && <p className="px-4 py-8 text-center text-sm text-muted">Aucune IP ne correspond.</p>}
        {shown.map((p) => {
          const soon = p.status === "ACTIVE" && p.daysLeft <= 3;
          const isOpen = expanded === p.id;
          return (
            <div key={p.id} id={p.id} className={`scroll-mt-24 border-t border-line first:border-t-0 md:first:border-t ${p.status !== "ACTIVE" ? "opacity-60" : ""}`}>
              <button type="button" onClick={() => setExpanded(isOpen ? null : p.id)} aria-expanded={isOpen}
                className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 px-4 py-3.5 text-left text-sm hover:bg-raised md:grid-cols-[1.4fr_1.6fr_1fr_1fr_24px]">
                <span className="font-mono text-[13px]">{p.ip}</span>
                <span className="order-3 flex min-w-0 items-center gap-2 md:order-none">
                  <Flag code={p.code} size="sm" /><span className="truncate">{p.city ? `${p.city}, ` : ""}{p.country}</span>
                  {p.isVip && <span className="chip tone-info">IP vierge</span>}
                </span>
                <span className="order-4 text-muted md:order-none md:text-fg">{new Date(p.expiresAt).toLocaleDateString("fr-FR")}</span>
                <span className="order-2 md:order-none"><Status s={p.status} soon={soon} /></span>
                <Icon name={isOpen ? "up" : "down"} size={20} className="hidden md:block" />
              </button>

              {isOpen && (
                <div className="space-y-4 bg-inner px-4 py-4">
                  <div className="flex items-center gap-2 rounded-lg border border-line bg-surface p-2 pl-4">
                    <code className="flex-1 break-all font-mono text-sm">{line(p)}</code>
                    <button type="button" className="btn-primary btn-sm shrink-0" onClick={() => copy(p.id, line(p))}>{copied === p.id ? "Copié" : "Copier"}</button>
                  </div>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-4">
                    <Item k="IP" v={p.ip} /><Item k={`Port ${proto.toUpperCase()}`} v={String(proto === "http" ? p.httpPort : p.socksPort)} />
                    <Item k="Utilisateur" v={p.username} /><Item k="Mot de passe" v={p.password} />
                    <Item k="Expire le" v={new Date(p.expiresAt).toLocaleDateString("fr-FR")} />
                    {p.status === "ACTIVE" && <Item k="Jours restants" v={String(Math.max(0, p.daysLeft))} />}
                  </dl>

                  {(p.renewable || p.replaceable) && (
                    <div className="flex flex-wrap gap-2">
                      {p.renewable && <button type="button" className="btn-outline" onClick={() => toggle(p.id, "renew")}>Prolonger cette IP</button>}
                      {p.replaceable && <button type="button" className="btn-outline" onClick={() => toggle(p.id, "replace")}>Remplacer l&apos;IP (gratuit)</button>}
                    </div>
                  )}

                  {open?.id === p.id && open.kind === "renew" && (
                    <SubmitForm action={renewAction} submit="Payer et prolonger" submitClassName="btn-primary" className="space-y-3 rounded-lg border border-line bg-surface p-4">
                      <input type="hidden" name="proxyId" value={p.id} />
                      <p className="text-sm text-muted">Gardez exactement l&apos;IP <b className="text-fg">{p.ip}</b>{(p.city || p.isVip) && " (options incluses)"}.</p>
                      {p.manual && <p className="text-[13px] text-muted">Prolongation confirmée par notre équipe sous 24 h.</p>}
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {p.renewOptions.map((o, i) => (
                          <label key={o.days} className="cursor-pointer rounded-lg border border-line p-3 text-center text-sm has-[:checked]:border-accent has-[:checked]:bg-raised has-[:checked]:text-accent">
                            <input type="radio" name="days" value={o.days} defaultChecked={o.days === 30 || (i === 0 && !p.renewOptions.some((x) => x.days === 30))} className="sr-only" />
                            <b className="font-semibold">{o.label}</b><br /><span className="text-xs text-muted">{o.price}</span>
                          </label>
                        ))}
                      </div>
                    </SubmitForm>
                  )}

                  {open?.id === p.id && open.kind === "replace" && (
                    <SubmitForm action={replaceAction} submit="Demander le remplacement" submitClassName="btn-primary" confirm="Votre IP actuelle sera remplacée. Continuer ?" className="space-y-3 rounded-lg border border-line bg-surface p-4">
                      <input type="hidden" name="proxyId" value={p.id} />
                      <p className="text-sm text-muted">1 remplacement gratuit, disponible jusqu&apos;au {p.replaceUntil && new Date(p.replaceUntil).toLocaleString("fr-FR")}.</p>
                      <input name="reason" className="input" placeholder="Plateforme où l'IP est bloquée (ex : TikTok)" maxLength={200} />
                    </SubmitForm>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-muted">{k}</dt><dd className="break-all font-mono text-[13px]">{v}</dd></div>;
}

function Status({ s, soon }: { s: ProxyRow["status"]; soon: boolean }) {
  const [label, tone] =
    s === "EXPIRED" ? ["Expirée", "tone-off"]
    : s === "SUSPENDED" ? ["Suspendue", "tone-bad"]
    : soon ? ["Expire bientôt", "tone-warn"]
    : ["Active", "tone-ok"];
  return <span className={`chip ${tone}`}>{label}</span>;
}
