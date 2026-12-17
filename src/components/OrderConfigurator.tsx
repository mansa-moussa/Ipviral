"use client";

import { Submit } from "./Submit";

import { useActionState, useEffect, useRef, useState } from "react";
import { checkoutAction } from "@/app/actions";
import type { Country, Plan } from "@/lib/catalog";
import { MAX_QTY } from "@/lib/catalog";
import { Flag, Icon } from "./ui";
import { cityPrice, cleanPrice, durationLabel, formatFcfa, quote, type Prices } from "@/lib/pricing";

const PACKS = [1, 3, 5];
const POPULAR = 5;

export type BuyInit = { country: string; city: string; quantity: number; days: number; clean: boolean; pickCountry: boolean };

const clampQty = (n: number) => Math.min(MAX_QTY, Math.max(1, Math.round(n) || 1));
const pct = (q: { discount: number; subtotal: number }) => (q.subtotal ? Math.round((q.discount / q.subtotal) * 100) : 0);

/**
 * Page d'achat, copie du formulaire « Create order » d'IPRoyal :
 * à gauche les étapes numérotées (durée et quantité, localisation, options), à droite le récapitulatif fixe.
 * La liste des pays est le catalogue IPRoyal complet : les pays en rupture restent visibles, grisés.
 */
export function OrderConfigurator({ countries, plans, prices, init }: { countries: Country[]; plans: Plan[]; prices: Prices; init: BuyInit }) {
  const [state, action] = useActionState(checkoutAction, undefined);
  const [countryCode, setCountry] = useState(init.country);
  const [city, setCity] = useState(init.city);
  const [qty, setQty] = useState(init.quantity);
  const [days, setDays] = useState(init.days);
  const [clean, setClean] = useState(init.clean);
  const [picker, setPicker] = useState(init.pickCountry);
  const [search, setSearch] = useState("");
  const [cityOpen, setCityOpen] = useState(!!init.city);
  const [details, setDetails] = useState(true);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!picker) return;
    const close = (e: MouseEvent) => pickerRef.current && !pickerRef.current.contains(e.target as Node) && setPicker(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [picker]);

  const c = countries.find((x) => x.code === countryCode) ?? countries[0];
  const opts = { city: !!city, clean };
  const q = quote(qty, days, opts, prices);
  const soldOut = !c.inStock && !clean;
  const inStock = countries.filter((x) => x.inStock).length;
  const needle = search.trim().toLowerCase();
  const list = needle ? countries.filter((x) => x.name.toLowerCase().includes(needle)) : countries;
  const custom = !PACKS.includes(qty);
  const upTo = qty < 3 ? 3 : qty < 5 ? 5 : 0;
  const up = upTo ? quote(upTo, days, opts, prices) : null;

  const pickCountry = (code: string) => { setCountry(code); setCity(""); setPicker(false); setSearch(""); };

  return (
    <form action={action}>
      <input type="hidden" name="country" value={c.code} />
      <input type="hidden" name="city" value={city} />
      <input type="hidden" name="quantity" value={qty} />
      <input type="hidden" name="days" value={days} />
      <input type="hidden" name="clean" value={clean ? "1" : ""} />

      <h1 className="page-title mt-6 mb-6">Nouvelle commande ISP</h1>

      <div className="flex flex-wrap items-start gap-5">
        {/* Colonne de gauche : les étapes */}
        <section className="panel min-w-0 flex-[999_1_560px] space-y-6">
          <div className="space-y-4">
            <h2 className="section-title">1. Choisir la durée</h2>
            <div role="tablist" aria-label="Durée" className="inline-flex max-w-full overflow-x-auto rounded-full bg-page p-1 [scrollbar-width:none]">
              {plans.map((p) => (
                <button key={p.id} type="button" role="tab" aria-selected={days === p.days} onClick={() => setDays(p.days)}
                  className={`h-8 shrink-0 whitespace-nowrap rounded-full px-2.5 text-sm sm:px-3 ${days === p.days ? "bg-cta text-white" : "text-muted hover:text-fg"}`}>
                  {p.days === 1 ? "24 heures" : `${p.days} jours`}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-stretch gap-3">
              {PACKS.map((n) => {
                const pq = quote(n, days, opts, prices);
                const on = qty === n;
                const off = pct(pq);
                return (
                  <button key={n} type="button" onClick={() => setQty(n)} aria-pressed={on}
                    className={`relative flex h-36 min-w-[132px] flex-1 flex-col overflow-hidden rounded-lg border text-center ${on ? "border-accent bg-raised" : "border-line hover:bg-raised"}`}>
                    {n === POPULAR ? <span className="block w-full bg-cta px-2 py-1.5 text-xs font-semibold text-white">Le plus choisi</span> : <span className="block h-7" />}
                    <span className={`mt-3 block text-xl leading-7 font-semibold ${on ? "text-accent" : ""}`}>{n}</span>
                    <span className={`block text-xs font-semibold ${on ? "text-accent" : ""}`}>IP</span>
                    <span className="mt-auto mb-4 block text-xs text-muted">
                      <span className="block h-4">{off ? `−${off} %` : ""}</span>
                      {formatFcfa(pq.perIp)} / IP
                    </span>
                  </button>
                );
              })}

              <div className="hidden flex-col items-center justify-center px-1 text-xs text-faint sm:flex" aria-hidden>
                <span className="w-px flex-1 bg-line" /><span className="py-1.5">ou</span><span className="w-px flex-1 bg-line" />
              </div>

              <div className={`flex h-36 min-w-[150px] flex-1 flex-col rounded-lg border p-4 ${custom ? "border-accent bg-raised" : "border-line"}`}>
                <label htmlFor="qty" className="label">Nombre d&apos;IP</label>
                <input id="qty" type="number" min={1} max={MAX_QTY} value={qty} onChange={(e) => setQty(clampQty(+e.target.value))} className="input h-8" />
                <span className="mt-auto block text-center text-xs text-muted">
                  <span className="block h-4">{pct(q) ? `−${pct(q)} %` : ""}</span>
                  {formatFcfa(q.perIp)} / IP
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-title">2. Choisir la localisation</h2>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-inner px-3 py-1.5 text-xs text-muted">
                <Icon name="globe" size={14} className="text-accent" /><b className="font-semibold text-accent">{inStock} pays</b> en stock sur {countries.length}
              </span>
            </div>

            <div className="space-y-4 rounded-lg bg-inner p-4">
              <p className="text-xs font-medium tracking-wide text-muted uppercase">Localisation</p>
              <div className="flex flex-wrap items-start gap-4">
                <div ref={pickerRef} className="relative min-w-0 flex-[999_1_280px]">
                  <span className="label">Pays du proxy</span>
                  <button type="button" onClick={() => setPicker(!picker)} aria-expanded={picker}
                    className="flex h-12 w-full items-center gap-3 rounded-lg border border-line bg-surface px-4 text-left text-sm">
                    <Flag code={c.code} />
                    <span className="flex-1 truncate font-medium">{c.name}</span>
                    <span className={`text-xs ${c.inStock ? "text-emerald-600 dark:text-emerald-400" : "text-muted"}`}>{c.inStock ? "En stock" : "Rupture de stock"}</span>
                    <Icon name={picker ? "up" : "down"} size={20} />
                  </button>
                  {picker && (
                    <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
                      <div className="border-b border-line p-2">
                        <span className="relative block">
                          <input autoFocus value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher un pays" aria-label="Rechercher un pays" className="input pl-10" />
                          <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
                        </span>
                      </div>
                      <ul className="max-h-80 overflow-y-auto py-1" role="listbox" aria-label="Pays">
                        {list.length === 0 && <li className="px-4 py-3 text-sm text-muted">Aucun pays trouvé.</li>}
                        {list.map((x) => {
                          const disabled = !x.inStock && !clean;
                          return (
                            <li key={x.code}>
                              <button type="button" role="option" aria-selected={x.code === c.code} disabled={disabled} onClick={() => pickCountry(x.code)}
                                className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm ${x.code === c.code ? "bg-raised text-accent" : ""} ${disabled ? "cursor-not-allowed text-muted" : "hover:bg-raised"}`}>
                                <Flag code={x.code} dim={!x.inStock} />
                                <span className="flex-1 truncate">{x.name}</span>
                                <span className="text-xs text-muted">{x.inStock ? `${x.cities.filter((v) => v.inStock).length || ""}${x.cities.some((v) => v.inStock) ? " villes" : ""}` : "Rupture de stock"}</span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </div>
                <div className="w-32 flex-[1_1_128px]">
                  <label htmlFor="qty-loc" className="label">Quantité</label>
                  <input id="qty-loc" type="number" min={1} max={MAX_QTY} value={qty} onChange={(e) => setQty(clampQty(+e.target.value))} className="input h-12 bg-surface" />
                </div>
              </div>

              {!cityOpen ? (
                <button type="button" onClick={() => setCityOpen(true)} className="inline-flex items-center gap-2 text-sm font-medium text-accent">
                  <Icon name="plus" size={18} />Ajouter une ville
                  <span className="font-normal text-muted">(+{formatFcfa(cityPrice(prices, days))} par IP)</span>
                </button>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="label mb-0">Ville <span className="font-normal text-muted">(+{formatFcfa(cityPrice(prices, days))} par IP pour {durationLabel(days)})</span></span>
                    <button type="button" onClick={() => { setCityOpen(false); setCity(""); }} className="text-xs text-muted hover:text-fg">Retirer</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CityChip on={!city} onClick={() => setCity("")}>Au hasard (inclus)</CityChip>
                    {c.cities.map((v) => (
                      <CityChip key={v.name} on={city === v.name} disabled={!v.inStock && !clean} onClick={() => setCity(v.name)}>{v.name}</CityChip>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="section-title">3. Options <span className="text-muted">(facultatives)</span></h2>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-5">
              <input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} className="mt-1 size-4 shrink-0 accent-[#0A55FF]" />
              <span className="flex-1">
                <span className="block">IP vierge, 0 % Fraud Score</span>
                <span className="block text-xs text-muted">Préparée par notre équipe, livraison sous 24 h</span>
              </span>
              <span className="shrink-0 rounded bg-page px-2 py-0.5 text-xs text-muted">+{formatFcfa(cleanPrice(prices, days))} par IP</span>
            </label>
          </div>
        </section>

        {/* Colonne de droite : le récapitulatif */}
        <aside className="panel w-full flex-[1_1_320px] space-y-4 lg:sticky lg:top-6">
          <h2 className="font-semibold">Récapitulatif</h2>

          <div className="rounded-lg border border-line">
            <button type="button" onClick={() => setDetails(!details)} aria-expanded={details} className="flex w-full items-center gap-3 px-3 py-3 text-left">
              <span className="flex-1">
                <span className="block text-sm font-semibold text-accent uppercase">Proxies</span>
                <span className="block text-sm text-muted">1 localisation, {qty} IP.</span>
              </span>
              <Icon name={details ? "up" : "down"} size={22} />
            </button>
            {details && (
              <div className="space-y-2 border-t border-line px-3 py-3 text-sm">
                <Line k="Pays" v={<span className="inline-flex items-center gap-2"><Flag code={c.code} size="sm" />{c.name}</span>} />
                <Line k="Ville" v={city || "Au hasard"} />
                <Line k="Durée" v={durationLabel(days)} />
                <Line k="Sous total" v={formatFcfa(q.subtotal)} />
                {q.discount > 0 && <Line k="Remise volume" v={`−${formatFcfa(q.discount)}`} accent />}
                {q.cityFee > 0 && <Line k="Ville au choix" v={`+${formatFcfa(q.cityFee)}`} />}
                {q.cleanFee > 0 && <Line k="IP vierge" v={`+${formatFcfa(q.cleanFee)}`} />}
              </div>
            )}
          </div>

          <p className="border-b border-line pb-1 font-semibold">Prix final</p>
          <p className="text-right text-[32px] leading-[42px] font-medium">{formatFcfa(q.total)}</p>

          <div className="space-y-2">
            <Submit className="btn-primary btn-lg w-full" disabled={soldOut}>{soldOut ? "Pays en rupture" : "Continuer"}</Submit>
            <p className="text-center text-xs text-muted">Orange Money, MTN MoMo, Wave, Moov, Airtel, carte bancaire</p>
          </div>
          {state?.error && <p className="rounded-lg border border-red-500/60 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">{state.error}</p>}

          <ul className="space-y-1 rounded-lg bg-inner px-3 py-2.5">
            {["Livraison en 2 minutes", "Remplacement gratuit sous 24 h"].map((t) => (
              <li key={t} className="flex items-center gap-3"><Icon name="check" size={20} className="text-accent" />{t}</li>
            ))}
          </ul>

          {up && (
            <div className="space-y-2 rounded-lg bg-inner p-2.5">
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm font-semibold">Ajoutez {upTo - qty} IP de plus</span>
                {pct(up) > 0 && <span className="rounded bg-cta px-2 py-0.5 text-xs text-white">{`−${pct(up)} %`}</span>}
              </div>
              <p className="flex items-baseline gap-2">
                <span className="text-xl font-semibold">{formatFcfa(up.total)}</span>
                {up.discount > 0 && <s className="text-sm text-muted">{formatFcfa(up.total + up.discount)}</s>}
              </p>
              <button type="button" onClick={() => setQty(upTo)} className="btn-outline w-full"><Icon name="plus" size={18} />Ajouter</button>
            </div>
          )}
        </aside>
      </div>
    </form>
  );
}

function CityChip({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-pressed={on}
      className={`h-8 rounded-full border px-3 text-sm ${on ? "border-accent bg-surface text-accent" : "border-line bg-surface"} ${disabled ? "cursor-not-allowed opacity-50" : "hover:border-accent"}`}>
      {children}
    </button>
  );
}

function Line({ k, v, accent }: { k: string; v: React.ReactNode; accent?: boolean }) {
  return <div className="flex justify-between gap-3"><span className="text-muted">{k}</span><span className={`text-right ${accent ? "font-medium text-accent" : ""}`}>{v}</span></div>;
}
