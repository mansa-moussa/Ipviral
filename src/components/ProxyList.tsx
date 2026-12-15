"use client";

import { useState } from "react";
import { renewAction, replaceAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";
import { Icon } from "./ui";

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

  const line = (p: ProxyRow) => {
    const port = proto === "http" ? p.httpPort : p.socksPort;
    if (format === "url") return `${proto}://${p.username}:${p.password}@${p.ip}:${port}`;
    return FORMATS[format].fmt!(p.ip, port, p.username, p.password);
  };
  const active = proxies.filter((p) => p.status === "ACTIVE");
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-[10px] border border-slate-200 bg-slate-50 p-1">
          {(["http", "socks5"] as const).map((p) => (
            <button key={p} onClick={() => setProto(p)} className={`h-9 rounded-lg px-4 text-sm font-semibold ${proto === p ? "bg-white text-ink shadow-sm" : "text-slate-500"}`}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
        <select value={format} onChange={(e) => setFormat(e.target.value as Format)} aria-label="Format" className="input h-11 w-auto">
          {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
        {active.length > 0 && (
          <div className="flex gap-2">
            <button className="btn-ghost btn-sm" onClick={() => copy("all", active.map(line).join("\n"))}><Icon name="copy" size={16} />{copied === "all" ? "Copié" : `Copier tout (${active.length})`}</button>
            <button className="btn-ghost btn-sm" onClick={download}><Icon name="download" size={16} />.txt</button>
          </div>
        )}
      </div>

      {proxies.map((p) => {
        const soon = p.status === "ACTIVE" && p.daysLeft <= 3;
        return (
          <div key={p.id} className={`card space-y-4 ${p.status !== "ACTIVE" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="code-badge">{p.code.slice(0, 2)}</span>
                <span className="font-semibold">{p.city ? `${p.city}, ` : ""}{p.country}</span>
                {p.isVip && <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-medium text-brand">IP vierge</span>}
              </div>
              <Status s={p.status} soon={soon} />
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2 pl-4">
              <code className="flex-1 break-all font-mono text-sm">{line(p)}</code>
              <button className="btn-primary btn-sm shrink-0" onClick={() => copy(p.id, line(p))}>{copied === p.id ? "Copié" : "Copier"}</button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
              <Item k="IP" v={p.ip} /><Item k={`Port ${proto.toUpperCase()}`} v={String(proto === "http" ? p.httpPort : p.socksPort)} />
              <Item k="Utilisateur" v={p.username} /><Item k="Mot de passe" v={p.password} />
              <Item k="Expire le" v={new Date(p.expiresAt).toLocaleDateString("fr-FR")} />
              {p.status === "ACTIVE" && <Item k="Jours restants" v={String(Math.max(0, p.daysLeft))} />}
            </dl>

            {(p.renewable || p.replaceable) && (
              <div className="flex flex-wrap gap-2">
                {p.renewable && <button className="btn-ghost btn-sm" onClick={() => toggle(p.id, "renew")}>Prolonger cette IP</button>}
                {p.replaceable && <button className="btn-ghost btn-sm" onClick={() => toggle(p.id, "replace")}>Remplacer l&apos;IP (gratuit)</button>}
              </div>
            )}

            {open?.id === p.id && open.kind === "renew" && (
              <SubmitForm action={renewAction} submit="Payer et prolonger" className="space-y-3 rounded-xl border border-slate-200 p-4">
                <input type="hidden" name="proxyId" value={p.id} />
                <p className="text-sm text-slate-600">Gardez exactement l&apos;IP <b className="text-ink">{p.ip}</b>{(p.city || p.isVip) && " (options incluses)"}.</p>
                {p.manual && <p className="text-[13px] text-slate-500">Prolongation confirmée par notre équipe sous 24 h.</p>}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {p.renewOptions.map((o, i) => (
                    <label key={o.days} className="cursor-pointer rounded-xl border border-slate-200 p-3 text-center text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-50 has-[:checked]:ring-1 has-[:checked]:ring-brand">
                      <input type="radio" name="days" value={o.days} defaultChecked={o.days === 30 || (i === 0 && !p.renewOptions.some((x) => x.days === 30))} className="sr-only" />
                      <b>{o.label}</b><br /><span className="text-[13px] text-slate-500">{o.price}</span>
                    </label>
                  ))}
                </div>
              </SubmitForm>
            )}

            {open?.id === p.id && open.kind === "replace" && (
              <SubmitForm action={replaceAction} submit="Demander le remplacement" confirm="Votre IP actuelle sera remplacée. Continuer ?" className="space-y-3 rounded-xl border border-slate-200 p-4">
                <input type="hidden" name="proxyId" value={p.id} />
                <p className="text-sm text-slate-600">1 remplacement gratuit, disponible jusqu&apos;au {p.replaceUntil && new Date(p.replaceUntil).toLocaleString("fr-FR")}.</p>
                <input name="reason" className="input" placeholder="Plateforme où l'IP est bloquée (ex : TikTok)" maxLength={200} />
              </SubmitForm>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Item({ k, v }: { k: string; v: string }) {
  return <div><dt className="text-xs text-slate-500">{k}</dt><dd className="break-all font-mono text-[13px]">{v}</dd></div>;
}

function Status({ s, soon }: { s: ProxyRow["status"]; soon: boolean }) {
  const [label, cls] =
    s === "EXPIRED" ? ["Expirée", "bg-slate-100 text-slate-600"]
    : s === "SUSPENDED" ? ["Suspendue", "bg-red-50 text-red-700"]
    : soon ? ["Expire bientôt", "bg-amber-50 text-amber-800"]
    : ["Active", "bg-emerald-50 text-emerald-700"];
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
