"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** Date et heure dans le fuseau du visiteur. Le serveur, lui, ne connaît que l'heure UTC et l'indique. */
export function LocalTime({ iso, className }: { iso: string; className?: string }) {
  const browser = useSyncExternalStore(noop, () => true, () => false);
  const text = new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", ...(browser ? {} : { timeZone: "UTC" }) });
  return <time dateTime={iso} className={className}>{browser ? text : `${text} UTC`}</time>;
}
