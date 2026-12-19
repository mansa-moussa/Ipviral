"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { fold, matchRank } from "@/lib/text";
import { Flag, Icon, Stock } from "./ui";

export type ComboOption = { value: string; label: string; note?: string; flag?: string; disabled?: boolean; stock?: boolean };

/**
 * Liste déroulante avec recherche (pays, villes). Recherche sans accents, flèches, Entrée et Échap au clavier,
 * rôles ARIA combobox et listbox. `name` ajoute un champ caché pour les formulaires.
 */
export function Combobox({ label, options, value, onChange, placeholder, search, empty = "Aucun résultat.", name, hint, className = "" }: {
  label: string;
  options: ComboOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  search: string;
  empty?: string;
  name?: string;
  hint?: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = options.find((o) => o.value === value);

  const shown = useMemo(() => {
    const needle = fold(q);
    if (!needle) return options;
    return options
      .map((o) => ({ o, rank: matchRank(o.label, needle) }))
      .filter((x) => x.rank >= 0)
      .sort((a, b) => a.rank - b.rank)
      .map((x) => x.o);
  }, [options, q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.querySelector(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" });
  }, [cursor, open]);

  const show = () => {
    setQ("");
    setCursor(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const pick = (o: ComboOption | undefined) => {
    if (!o || o.disabled) return;
    onChange(o.value);
    setOpen(false);
    button.current?.focus();
  };
  /** Prochaine ligne sélectionnable dans la direction demandée. */
  const move = (from: number, step: number) => {
    for (let i = from; i >= 0 && i < shown.length; i += step) if (!shown[i].disabled) return setCursor(i);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(cursor + 1, 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(cursor - 1, -1); }
    else if (e.key === "Home") { e.preventDefault(); move(0, 1); }
    else if (e.key === "End") { e.preventDefault(); move(shown.length - 1, -1); }
    else if (e.key === "Enter") { e.preventDefault(); pick(shown[cursor]); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); button.current?.focus(); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={root} className={`relative min-w-0 ${className}`}>
      <span id={`${id}-label`} className="label">{label}{hint}</span>
      {name && <input type="hidden" name={name} value={value} />}
      <button ref={button} type="button" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => (open ? setOpen(false) : show())}
        onKeyDown={(e) => { if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); show(); } }}
        className="flex h-[50px] w-full items-center gap-3 rounded-xl border border-line bg-(--c-field) px-4 text-left text-base text-fg transition-colors hover:border-accent/60 aria-expanded:border-accent">
        {selected?.flag && <Flag code={selected.flag} />}
        <span id={`${id}-value`} className={`min-w-0 flex-1 truncate ${selected ? "font-semibold" : "text-muted"}`}>{selected?.label ?? placeholder}</span>
        <Icon name={open ? "up" : "down"} size={20} className="shrink-0 text-muted" />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-line bg-surface text-fg shadow-[0_24px_60px_-20px_rgba(2,8,23,.45)]">
          <div className="relative border-b border-line p-2">
            <input autoFocus value={q} onChange={(e) => { setQ(e.target.value); setCursor(0); }} onKeyDown={onKey}
              role="combobox" aria-expanded aria-controls={`${id}-list`} aria-activedescendant={shown[cursor] ? `${id}-${cursor}` : undefined} aria-autocomplete="list" aria-label={search}
              placeholder={search} autoComplete="off" spellCheck={false} className="input pl-10" />
            <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-5.5 -translate-y-1/2 text-muted" />
          </div>
          <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="max-h-72 overflow-y-auto overscroll-contain py-1">
            {shown.length === 0 && <li className="px-4 py-3 text-sm text-muted">{empty}</li>}
            {shown.map((o, i) => (
              <li key={o.value} id={`${id}-${i}`} data-i={i} role="option" aria-selected={o.value === value} aria-disabled={o.disabled || undefined}
                onPointerMove={() => !o.disabled && cursor !== i && setCursor(i)}
                onClick={() => pick(o)}
                className={`flex min-h-11 items-center gap-3 px-4 py-2 text-[15px] ${o.disabled ? "cursor-not-allowed text-muted" : "cursor-pointer"} ${i === cursor && !o.disabled ? "bg-raised" : ""} ${o.value === value ? "font-semibold text-accent" : ""}`}>
                {o.flag && <Flag code={o.flag} dim={o.disabled} />}
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.note && <span className="shrink-0 text-[13px] font-normal text-muted">{o.note}</span>}
                {o.stock !== undefined && <Stock on={o.stock} />}
                {o.value === value && <Icon name="check" size={18} className="shrink-0" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
