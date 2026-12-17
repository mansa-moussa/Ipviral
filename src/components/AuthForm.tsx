"use client";

import { Submit } from "./Submit";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction } from "@/app/actions";

export function AuthForm({ mode, next, google, error }: { mode: "login" | "register"; next?: string; google?: boolean; error?: string }) {
  const [state, action, pending] = useActionState(mode === "login" ? loginAction : registerAction, undefined);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form action={action} className="card mx-auto my-16 max-w-md space-y-5 p-8">
      <h1 className="text-2xl font-bold tracking-tight">{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      {(next?.startsWith("/checkout") || next?.startsWith("/dashboard/buy")) && <Steps />}
      {error && !state?.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {google && (
        <>
          <a href={`/api/auth/google${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="btn-ghost w-full">
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.7 13.3l7.8 6C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.6 7l7.4 5.8c4.3-4 6.9-9.9 6.9-17.3z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.8-6C1 16.6 0 20.2 0 24s1 7.4 2.7 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg>
            Continuer avec Google
          </a>
          {mode === "register" && <p className="text-center text-xs text-slate-500">En continuant avec Google, vous acceptez les <Link href="/cgu" className="underline">CGU</Link>.</p>}
          <div className="flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-slate-200" />ou avec un email<span className="h-px flex-1 bg-slate-200" /></div>
        </>
      )}
      <input type="hidden" name="next" value={next ?? ""} />
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
      <div><label className="label" htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} className="input" /></div>
      {mode === "register" && (
        <label className="flex items-start gap-2 text-sm text-slate-600">
          <input type="checkbox" name="cgu" required className="mt-1 accent-[#0a55ff]" />
          <span>J&apos;accepte les <Link href="/cgu" className="underline" target="_blank">CGU</Link> et m&apos;engage à ne pas utiliser les proxies pour des activités illégales.</span>
        </label>
      )}
      {state?.error && <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <Submit className="btn-primary w-full">{mode === "login" ? "Se connecter" : "Créer mon compte"}</Submit>
      <p className="text-center text-sm text-slate-500">
        {mode === "login" ? <>Pas de compte ? <Link className="font-medium text-brand" href={`/register${q}`}>Inscription</Link></> : <>Déjà inscrit ? <Link className="font-medium text-brand" href={`/login${q}`}>Connexion</Link></>}
      </p>
    </form>
  );
}

function Steps() {
  return (
    <ol className="flex gap-2 text-xs">
      {["Offre", "Compte", "Paiement"].map((s, i) => (
        <li key={s} className={`flex-1 rounded-lg border px-2 py-1.5 text-center ${i === 1 ? "border-brand bg-brand-50 font-medium text-brand" : "border-slate-200 text-slate-500"}`}>
          {i + 1}. {s}
        </li>
      ))}
    </ol>
  );
}
