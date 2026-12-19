"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="mx-auto max-w-[560px] px-5 py-28">
      <h1 className="big-title">Un problème est survenu de notre côté.</h1>
      <p className="mt-4 text-[17px] leading-7 text-muted">Réessayez dans un instant. Si un paiement était en cours, il n&apos;est pas perdu : la commande se trouve dans votre espace.</p>
      {error.digest && <p className="mt-3 text-sm text-muted">Référence à donner au support : {error.digest}</p>}
      <div className="mt-7 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="btn-primary h-12 px-6 text-base">Réessayer</button>
        <Link href="/support" className="btn-ghost h-12 px-6 text-base">Écrire au support</Link>
      </div>
    </div>
  );
}
