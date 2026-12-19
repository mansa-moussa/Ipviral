"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Relit la page toutes les 4 secondes, puis propose de le faire à la main après 5 minutes. */
export function AutoRefresh() {
  const router = useRouter();
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (tries >= 75) return;
    const t = setTimeout(() => { router.refresh(); setTries(tries + 1); }, 4000);
    return () => clearTimeout(t);
  }, [tries, router]);
  return tries >= 75 ? <button type="button" onClick={() => setTries(0)} className="btn-ghost mb-8">Vérifier à nouveau</button> : null;
}
