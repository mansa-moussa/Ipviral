"use client";

import { useState } from "react";

/** Longues listes : on affiche par paquets. `pinned` force l'affichage d'un élément précis (lien direct). */
export function useShowMore<T extends { id: string }>(all: T[], step: number, pinned?: string | null) {
  const [count, setCount] = useState(step);
  const at = pinned ? all.findIndex((x) => x.id === pinned) + 1 : 0;
  const limit = Math.max(count, at);
  return { items: all.slice(0, limit), left: Math.max(0, all.length - limit), onMore: () => setCount(limit + step) };
}

export function ShowMore({ left, onMore }: { left: number; onMore: () => void }) {
  if (!left) return null;
  return <div className="border-t border-line p-4 text-center"><button type="button" onClick={onMore} className="btn-ghost">Afficher la suite ({left})</button></div>;
}
