"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { forgotAction, loginAction, mfaAction, registerAction, resendCodeAction, resetAction, verifyEmailAction } from "@/app/auth-actions";
import { CodeField, FormMessage, KeptInput, PasswordField } from "./Fields";
import { Submit } from "./Submit";

const big = "btn-primary h-12 w-full text-base";

export function AuthForm({ mode, next, google, error, ok }: { mode: "login" | "register"; next?: string; google?: boolean; error?: string; ok?: string }) {
  const login = mode === "login";
  const [state, action] = useActionState(login ? loginAction : registerAction, undefined);
  const [email, setEmail] = useState("");
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <>
      <h1 className="page-title">{login ? "Connexion" : "Créer un compte"}</h1>
      <p className="mt-2 text-[15px] text-slate-600">
        {login ? <>Pas encore de compte ? <Link className="link font-semibold" href={`/register${q}`}>Créer un compte</Link></> : <>Déjà inscrit ? <Link className="link font-semibold" href={`/login${q}`}>Se connecter</Link></>}
      </p>

      <div className="mt-7 space-y-5">
        <FormMessage state={state?.error ? state : { error, ok }} />
        {google && (
          <>
            <a href={`/api/auth/google${q}`} className="btn-ghost h-12 w-full text-base"><GoogleLogo />Continuer avec Google</a>
            {!login && <p className="text-center text-[13px] text-slate-500">En continuant avec Google, vous acceptez les <Link href="/cgu" className="underline">conditions d&apos;utilisation</Link>.</p>}
            <div className="flex items-center gap-3 text-[13px] text-slate-500"><span className="h-px flex-1 bg-slate-200" />ou avec un email<span className="h-px flex-1 bg-slate-200" /></div>
          </>
        )}
        <form action={action} className="space-y-5">
          <input type="hidden" name="next" value={next ?? ""} />
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required maxLength={254} autoComplete={login ? "username" : "email"} value={email} onChange={(e) => setEmail(e.target.value)} className="input h-12" />
          </div>
          <PasswordField name="password" label="Mot de passe" autoComplete={login ? "current-password" : "new-password"} rules={!login} email={email}
            aside={login && <Link href="/mot-de-passe-oublie" className="link text-[13px]">Mot de passe oublié ?</Link>} />
          {!login && (
            <label className="flex items-start gap-2.5 text-sm leading-5 text-slate-600">
              <input type="checkbox" name="cgu" required defaultChecked={!!state?.error} className="mt-0.5 size-4 shrink-0 accent-brand" />
              <span>J&apos;accepte les <Link href="/cgu" className="underline" target="_blank">conditions d&apos;utilisation</Link> et la <Link href="/confidentialite" className="underline" target="_blank">politique de confidentialité</Link>.</span>
            </label>
          )}
          <Submit className={big}>{login ? "Se connecter" : "Créer mon compte"}</Submit>
        </form>
      </div>
    </>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotAction, undefined);
  return (
    <form action={action} className="mt-7 space-y-5">
      <FormMessage state={state} />
      <div><label className="label" htmlFor="email">Email du compte</label><KeptInput id="email" name="email" type="email" required maxLength={254} autoComplete="username" className="input h-12" /></div>
      <Submit className={big}>{state?.ok ? "Renvoyer le lien" : "Recevoir le lien"}</Submit>
    </form>
  );
}

export function ResetForm({ token, email }: { token: string; email: string }) {
  const [state, action] = useActionState(resetAction, undefined);
  return (
    <form action={action} className="mt-7 space-y-5">
      <FormMessage state={state} />
      <input type="hidden" name="token" value={token} />
      {/* Aide les gestionnaires de mots de passe à enregistrer le bon compte. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <PasswordField name="password" label="Nouveau mot de passe" autoComplete="new-password" rules email={email} />
      <PasswordField name="confirm" label="Confirmer le mot de passe" autoComplete="new-password" />
      <Submit className={big}>Enregistrer le mot de passe</Submit>
    </form>
  );
}

export function MfaForm() {
  const [state, action] = useActionState(mfaAction, undefined);
  const [recovery, setRecovery] = useState(false);
  return (
    <form action={action} className="mt-7 space-y-5">
      <FormMessage state={state} />
      <CodeField key={String(recovery)} label={recovery ? "Code de secours" : "Code à 6 chiffres"} allowRecovery={recovery} autoFocus />
      <Submit className={big}>Valider</Submit>
      <button type="button" onClick={() => setRecovery(!recovery)} className="link block w-full text-center text-sm">
        {recovery ? "Utiliser le code de l'application" : "Je n'ai pas mon téléphone : utiliser un code de secours"}
      </button>
    </form>
  );
}

export function VerifyForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyEmailAction, undefined);
  const [sent, resend] = useActionState(resendCodeAction, undefined);
  return (
    <div className="mt-7 space-y-5">
      <FormMessage state={state ?? sent} />
      <form action={action} className="space-y-5">
        <input type="hidden" name="next" value={next} />
        <CodeField label="Code à 6 chiffres" autoFocus />
        <Submit className={big}>Confirmer mon adresse</Submit>
      </form>
      <form action={resend} className="text-center"><Submit className="link inline-flex items-center gap-2 text-sm">Renvoyer un code</Submit></form>
    </div>
  );
}

export function GoogleLogo() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden className="shrink-0"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z" /><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.6 7l7.4 5.8c4.3-4 6.9-9.9 6.9-17.3z" /><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z" /><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z" /></svg>
  );
}
