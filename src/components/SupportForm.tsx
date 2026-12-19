"use client";

import { useActionState, useState } from "react";
import { supportAction } from "@/app/support-actions";
import { FormMessage, KeptInput } from "./Fields";
import { Submit } from "./Submit";

export function SupportForm({ email }: { email: string }) {
  const [state, action] = useActionState(supportAction, undefined);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  if (state?.ok) return <div className="panel"><FormMessage state={state} /></div>;
  return (
    <form action={action} className="panel space-y-5">
      <FormMessage state={state} />
      <div><label className="label" htmlFor="email">Votre email</label><KeptInput id="email" name="email" type="email" required maxLength={254} autoComplete="email" initial={email} className="input h-12" /></div>
      <div>
        <label className="label" htmlFor="subject">Sujet</label>
        <select id="subject" name="subject" required key={state?.error} defaultValue={subject} onChange={(e) => setSubject(e.target.value)} className="input h-12">
          <option value="" disabled>Choisir un sujet</option>
          {["Commande ou livraison", "Paiement", "Problème avec une IP", "Connexion à mon compte", "Autre question"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div><label className="label" htmlFor="message">Message</label><textarea id="message" name="message" required minLength={10} maxLength={4000} rows={6} value={message} onChange={(e) => setMessage(e.target.value)} className="input h-auto py-3 leading-6" /></div>
      {/* Champ piège pour les robots : invisible, il doit rester vide. */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <Submit className="btn-primary h-12 w-full text-base">Envoyer</Submit>
    </form>
  );
}
