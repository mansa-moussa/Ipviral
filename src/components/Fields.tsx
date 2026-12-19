"use client";

import { useState } from "react";
import { passwordProblem } from "@/lib/security/password-rules";
import { Icon } from "./ui";

/** Mot de passe avec bouton pour l'afficher. `rules` ajoute les conseils en direct pour un nouveau mot de passe. */
export function PasswordField({ name, label, autoComplete, rules = false, email = "", aside }: {
  name: string; label: string; autoComplete: "current-password" | "new-password"; rules?: boolean; email?: string; aside?: React.ReactNode;
}) {
  const [shown, setShown] = useState(false);
  const [value, setValue] = useState("");
  const problem = rules && value ? passwordProblem(value, email) : null;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label className="label" htmlFor={`f-${name}`}>{label}</label>
        {aside}
      </div>
      <div className="relative">
        <input id={`f-${name}`} name={name} type={shown ? "text" : "password"} required maxLength={200} autoComplete={autoComplete} value={value} onChange={(e) => setValue(e.target.value)}
          aria-describedby={rules ? `f-${name}-help` : undefined} className="input h-12 pr-12" />
        <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Masquer le mot de passe" : "Afficher le mot de passe"} aria-pressed={shown}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted hover:text-fg">
          <Icon name={shown ? "eyeOff" : "eye"} size={20} />
        </button>
      </div>
      {rules && (
        <p id={`f-${name}-help`} aria-live="polite" className={`mt-1.5 text-[13px] leading-5 ${problem ? "text-amber-700 dark:text-amber-300" : value ? "text-emerald-700 dark:text-emerald-400" : "text-muted"}`}>
          {problem ?? (value ? "Mot de passe accepté." : "10 caractères au minimum. Une petite phrase est facile à retenir et solide.")}
        </p>
      )}
    </div>
  );
}

/** Champ qui garde sa valeur quand le serveur refuse le formulaire (React vide les champs après chaque envoi). */
export function KeptInput({ initial = "", ...props }: { initial?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange">) {
  const [value, setValue] = useState(initial);
  return <input {...props} value={value} onChange={(e) => setValue(e.target.value)} />;
}

/** Code à 6 chiffres. Le téléphone propose le clavier numérique et le code reçu. */
export function CodeField({ label, name = "code", allowRecovery = false, autoFocus = false }: { label: string; name?: string; allowRecovery?: boolean; autoFocus?: boolean }) {
  return (
    <div>
      <label className="label" htmlFor={`f-${name}`}>{label}</label>
      <input id={`f-${name}`} name={name} required autoFocus={autoFocus} autoComplete="one-time-code" inputMode={allowRecovery ? "text" : "numeric"}
        pattern={allowRecovery ? undefined : "[0-9 ]{6,7}"} maxLength={allowRecovery ? 12 : 7} title="Code à 6 chiffres" spellCheck={false} autoCapitalize="off"
        className="input h-14 text-center font-mono text-2xl tracking-[0.3em]" />
    </div>
  );
}

export function FormMessage({ state }: { state?: { error?: string; ok?: string } }) {
  if (!state?.error && !state?.ok) return null;
  return state.error
    ? <p role="alert" className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm leading-5 text-red-700 dark:text-red-300">{state.error}</p>
    : <p role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm leading-5 text-emerald-800 dark:text-emerald-300">{state.ok}</p>;
}
