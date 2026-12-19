"use client";

import { useEffect, useRef, useState } from "react";
import { COUNTRY_POS, landPositions } from "@/lib/geo";
import type { GlobeHandle } from "./globe-scene";
import { Flag } from "./ui";

/** Drapeaux posés sur le globe quand aucun pays n'est choisi. */
const PINNED = ["US", "CA", "BR", "GB", "FR", "DE", "ES", "SE", "JP", "AU"];

/**
 * Globe 3D. Three.js n'est téléchargé que dans le navigateur, une fois la page affichée.
 * Sans WebGL, ou si le téléphone est en économie de données, un dessin fixe le remplace.
 */
export function Globe({ codes, focus = null, names = {}, className = "" }: { codes: string[]; focus?: string | null; names?: Record<string, string>; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const handle = useRef<GlobeHandle | null>(null);
  const wanted = useRef(focus);
  const [ready, setReady] = useState(false);
  const known = codes.filter((c) => COUNTRY_POS[c]);
  const key = known.join(",");

  useEffect(() => {
    const el = canvas.current!;
    let cancelled = false;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

    const place: Parameters<typeof import("./globe-scene").createGlobe>[0]["onFrame"] = (project) => {
      for (const pin of layer.current?.children ?? []) {
        const node = pin as HTMLElement;
        const p = project(node.dataset.code!);
        const shown = p && p.front > 0;
        node.style.opacity = shown ? String(Math.min(1, p.front * 6)) : "0";
        if (shown) node.style.transform = `translate(${p.x}px, ${p.y}px)`;
      }
    };
    const load = async () => {
      try {
        if (saveData) throw new Error("économie de données");
        const { createGlobe } = await import("./globe-scene");
        if (cancelled) return;
        handle.current = createGlobe({ canvas: el, codes: key.split(","), still, onFrame: place });
        handle.current.focus(wanted.current);
      } catch {
        if (!cancelled) drawFlat(el);
      }
      if (!cancelled) setReady(true);
    };
    // Après l'affichage du texte : le globe ne doit pas retarder la page.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(load, { timeout: 1200 }) : window.setTimeout(load, 200);
    return () => {
      cancelled = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number);
      else clearTimeout(idle as number);
      handle.current?.dispose();
      handle.current = null;
    };
  }, [key]);

  useEffect(() => {
    wanted.current = focus;
    handle.current?.focus(focus);
  }, [focus]);

  const pins = focus && COUNTRY_POS[focus] ? [focus] : PINNED.filter((c) => known.includes(c));
  return (
    <div className={`relative aspect-square select-none ${className}`} aria-hidden>
      <canvas ref={canvas} className={`absolute inset-0 size-full cursor-grab touch-pan-y transition-opacity duration-700 active:cursor-grabbing ${ready ? "opacity-100" : "opacity-0"}`} />
      <div ref={layer} className="pointer-events-none absolute inset-0 overflow-hidden">
        {pins.map((c) => (
          <span key={c} data-code={c} className="absolute top-0 left-0 opacity-0">
            <span className="absolute bottom-2 left-0 flex -translate-x-1/2 items-center gap-2 rounded-lg bg-white p-1 text-[13px] font-semibold whitespace-nowrap text-ink shadow-[0_6px_20px_rgba(2,8,23,.35)]">
              <Flag code={c} size="sm" />{focus === c && <span className="pr-1.5">{names[c] ?? c}</span>}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Version sans WebGL : une projection simple, dessinée une fois. */
function drawFlat(el: HTMLCanvasElement) {
  // Un canvas qui a déjà un contexte WebGL n'accepte pas de contexte 2D.
  const ctx = el.getContext("2d");
  if (!ctx) return;
  const size = (el.width = el.height = el.clientWidth * 2), c = size / 2, r = size * 0.42;
  const bg = ctx.createRadialGradient(c * 0.8, c * 0.7, 0, c, c, r);
  bg.addColorStop(0, "#14306f"); bg.addColorStop(0.8, "#0a1330"); bg.addColorStop(1, "#0a55ff");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fill();
  ctx.fillStyle = "#4b86ff";
  const land = landPositions(), tilt = 0.4, cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let i = 0; i < land.length; i += 3) {
    const [x, y, z] = [land[i], land[i + 1] * cos - land[i + 2] * sin, land[i + 1] * sin + land[i + 2] * cos];
    if (z < 0.05) continue;
    ctx.beginPath(); ctx.arc(c + x * r, c - y * r, size * 0.0028, 0, 7); ctx.fill();
  }
}
