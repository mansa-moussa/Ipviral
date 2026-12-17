"use client";

import { Submit } from "./Submit";

import { useActionState } from "react";
import type { FormState } from "@/app/actions";

type Action = (s: FormState, fd: FormData) => Promise<FormState>;

/** Petit wrapper de formulaire avec retour d'erreur/succès et état « en cours ». */
export function SubmitForm({ action, children, submit, className, confirm: confirmMsg, submitClassName = "btn-primary w-full" }: {
  action: Action; children?: React.ReactNode; submit: string; className?: string; confirm?: string; submitClassName?: string;
}) {
  const [state, run] = useActionState(action, undefined);
  return (
    <form action={run} className={className} onSubmit={(e) => { if (confirmMsg && !window.confirm(confirmMsg)) e.preventDefault(); }}>
      {children}
      <Submit className={submitClassName}>{submit}</Submit>
      {state?.error && <p className="mt-3 rounded-lg border border-red-500/60 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-400">{state.error}</p>}
      {state?.ok && <p className="mt-3 rounded-lg border border-emerald-500/60 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">{state.ok}</p>}
    </form>
  );
}
