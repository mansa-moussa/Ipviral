"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/actions";

type Action = (s: FormState, fd: FormData) => Promise<FormState>;

/** Petit wrapper de formulaire avec retour d'erreur/succès et état « en cours ». */
export function SubmitForm({ action, children, submit, className, confirm: confirmMsg }: {
  action: Action; children?: React.ReactNode; submit: string; className?: string; confirm?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className={className} onSubmit={(e) => { if (confirmMsg && !window.confirm(confirmMsg)) e.preventDefault(); }}>
      {children}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Veuillez patienter…" : submit}</button>
      {state?.error && <p className="mt-2 rounded-lg bg-red-500/10 p-2 text-sm text-red-300">{state.error}</p>}
      {state?.ok && <p className="mt-2 rounded-lg bg-emerald-500/10 p-2 text-sm text-emerald-300">{state.ok}</p>}
    </form>
  );
}
