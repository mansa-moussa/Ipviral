"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction } from "@/app/actions";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const [state, action, pending] = useActionState(mode === "login" ? loginAction : registerAction, undefined);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <form action={action} className="card mx-auto mt-10 max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{mode === "login" ? "Connexion" : "Créer un compte"}</h1>
      <input type="hidden" name="next" value={next ?? ""} />
      <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
      <div><label className="label" htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" required minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} className="input" /></div>
      {mode === "register" && (
        <label className="flex items-start gap-2 text-sm text-slate-300">
          <input type="checkbox" name="cgu" required className="mt-1 accent-emerald-500" />
          <span>J&apos;accepte les <Link href="/cgu" className="underline" target="_blank">CGU</Link> et m&apos;engage à ne pas utiliser les proxies pour des activités illégales.</span>
        </label>
      )}
      {state?.error && <p className="rounded-lg bg-red-500/10 p-3 text-sm text-red-300">{state.error}</p>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "…" : mode === "login" ? "Se connecter" : "Créer mon compte"}</button>
      <p className="text-center text-sm text-slate-400">
        {mode === "login" ? <>Pas de compte ? <Link className="text-emerald-400" href={`/register${q}`}>Inscription</Link></> : <>Déjà inscrit ? <Link className="text-emerald-400" href={`/login${q}`}>Connexion</Link></>}
      </p>
    </form>
  );
}
