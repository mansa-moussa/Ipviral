"use client";

import { useTopLoader } from "nextjs-toploader";
import { useEffect } from "react";
import { useFormStatus } from "react-dom";

/** Bouton d'envoi de formulaire : se bloque et affiche un indicateur pendant l'action, et lance la barre de chargement. */
export function Submit({ children, className = "btn-ghost btn-sm", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const { pending } = useFormStatus();
  const loader = useTopLoader();
  useEffect(() => {
    if (pending) loader.start();
    else loader.done();
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <button {...rest} className={className} disabled={pending || rest.disabled} aria-busy={pending}>
      {pending && <span className="size-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" aria-hidden />}
      {children}
    </button>
  );
}
