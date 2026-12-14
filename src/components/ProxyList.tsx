"use client";

import { useState } from "react";
import { renewAction, replaceAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

export type ProxyRow = {
  id: string; flag: string; country: string; ip: string; httpPort: number; socksPort: number;
  username: string; password: string; expiresAt: string; status: "ACTIVE" | "EXPIRED" | "SUSPENDED";
  daysLeft: number; replaceable: boolean; replaceUntil: string | null; isVip: boolean; renewable: boolean;
  city: string | null; manual: boolean; renewPrices: Record<1 | 3 | 6, string>;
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
  const active = proxies.filter((p) => p.status === "ACTIVE");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-slate-700 p-1">
          {(["http", "socks5"] as const).map((p) => (
            <button key={p} onClick={() => setProto(p)} className={`rounded-lg px-4 py-1.5 text-sm font-semibold ${proto === p ? "bg-emerald-500 text-slate-950" : "text-slate-300"}`}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
        <select value={format} onChange={(e) => setFormat(e.target.value as Format)} aria-label="Format" className="input w-auto py-2">
          {Object.entries(FORMATS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
        </select>
        {active.length > 0 && (
          <div className="flex gap-2">
            <button className="btn-ghost" onClick={() => copy("all", active.map(line).join("\n"))}>{copied === "all" ? "✓ Copié" : `Copier tout (${active.length})`}</button>
            <button className="btn-ghost" onClick={download}>⬇ .txt</button>
          </div>
        )}
      </div>

      {proxies.map((p) => {
        const soon = p.status === "ACTIVE" && p.daysLeft <= 3;
        return (
          <div key={p.id} className={`card space-y-3 ${p.status !== "ACTIVE" ? "opacity-60" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{p.flag}</span>
                <span className="font-semibold">{p.city ? `${p.city}, ` : ""}{p.country}</span>
                {p.isVip && <span className="rounded bg-amber-500/20 px-2 text-xs text-amber-300">IP vierge</span>}
              </div>
              <Status s={p.status} soon={soon} />
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-slate-950 p-3">
              <code className="flex-1 break-all text-sm text-emerald-300">{line(p)}</code>
              <button className="btn-primary shrink-0 px-3 py-1.5" onClick={() => copy(p.id, line(p))}>{copied === p.id ? "✓" : "Copier"}</button>
            </div>

            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
              <Item k="IP" v={p.ip} /><Item k={`Port ${proto.toUpperCase()}`} v={String(proto === "http" ? p.httpPort : p.socksPort)} />
              <Item k="Utilisateur" v={p.username} /><Item k="Mot de passe" v={p.password} />
              <Item k="Expire le" v={new Date(p.expiresAt).toLocaleDateString("fr-FR")} />
              {p.status === "ACTIVE" && <Item k="Jours restants" v={String(Math.max(0, p.daysLeft))} />}
            </dl>

            <div className="flex flex-wrap gap-2">
              {p.renewable && <button className="btn-ghost" onClick={() => setOpen(open?.id === p.id && open.kind === "renew" ? null : { id: p.id, kind: "renew" })}>Prolonger cette IP</button>}
              {p.replaceable && <button className="btn-ghost text-amber-300" onClick={() => setOpen(open?.id === p.id && open.kind === "replace" ? null : { id: p.id, kind: "replace" })}>Remplacer l&apos;IP (gratuit)</button>}
            </div>

            {open?.id === p.id && open.kind === "renew" && (
              <SubmitForm action={renewAction} submit="Payer et prolonger" className="space-y-2 rounded-xl border border-slate-800 p-3">
                <input type="hidden" name="proxyId" value={p.id} />
                <p className="text-sm text-slate-300">Conservez exactement l&apos;IP <b>{p.ip}</b>{(p.city || p.isVip) && " (options incluses)"} :</p>
                {p.manual && <p className="text-xs text-amber-300">Prolongation confirmée par notre équipe sous 24h.</p>}
                <div className="grid grid-cols-3 gap-2">
                  {([1, 3, 6] as const).map((m) => (
                    <label key={m} className="cursor-pointer rounded-xl border border-slate-700 p-2 text-center text-sm has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-500/10">
                      <input type="radio" name="months" value={m} defaultChecked={m === 3} className="sr-only" />
                      <b>{m} mois</b><br /><span className="text-xs text-slate-400">{p.renewPrices[m]}</span>
                    </label>
                  ))}
                </div>
              </SubmitForm>
            )}

            {open?.id === p.id && open.kind === "replace" && (
              <SubmitForm action={replaceAction} submit="Remplacer maintenant" confirm="Votre IP actuelle sera définitivement remplacée. Continuer ?" className="space-y-2 rounded-xl border border-amber-500/30 p-3">
                <input type="hidden" name="proxyId" value={p.id} />
                <p className="text-sm text-slate-300">1 remplacement gratuit, disponible jusqu&apos;au {p.replaceUntil && new Date(p.replaceUntil).toLocaleString("fr-FR")}.</p>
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
  return <div><dt className="text-slate-500">{k}</dt><dd className="break-all font-mono">{v}</dd></div>;
}

function Status({ s, soon }: { s: ProxyRow["status"]; soon: boolean }) {
  if (s === "EXPIRED") return <span className="rounded-full bg-slate-700 px-2.5 py-0.5 text-xs">Expiré</span>;
  if (s === "SUSPENDED") return <span className="rounded-full bg-red-500/20 px-2.5 py-0.5 text-xs text-red-300">Suspendu</span>;
  if (soon) return <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs text-amber-300">Expire bientôt</span>;
  return <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-300">Actif</span>;
}
