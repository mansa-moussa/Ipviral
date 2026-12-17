"use client";

import { adminAddAccountAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

/** Ajout d'un ou plusieurs comptes : une clé API par ligne. Le solde est lu chez le fournisseur. */
export function AccountForm() {
  const inAYear = new Date(Date.now() + 365 * 86_400_000).toISOString().slice(0, 10);
  return (
    <SubmitForm action={adminAddAccountAction} submit="Ajouter les comptes" className="grid gap-4 sm:grid-cols-3">
      <div className="sm:col-span-3">
        <label className="label" htmlFor="acc-keys">Clés API, une par ligne</label>
        <textarea id="acc-keys" name="keys" required rows={5} spellCheck={false} autoComplete="off" className="input h-auto py-3 font-mono text-sm" placeholder={"clé du compte 1\nclé du compte 2\n…"} />
      </div>
      <div>
        <label className="label" htmlFor="acc-provider">Fournisseur</label>
        <select id="acc-provider" name="provider" className="input" defaultValue="IPROYAL"><option value="IPROYAL">IPRoyal (crédits)</option><option value="PROXYWING">ProxyWing (secours)</option></select>
      </div>
      <div>
        <label className="label" htmlFor="acc-exp">Crédits valables jusqu&apos;au</label>
        <input id="acc-exp" name="creditsExpireAt" type="date" defaultValue={inAYear} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="acc-priority">Priorité (petit = utilisé en premier)</label>
        <input id="acc-priority" name="priority" type="number" min={0} defaultValue={1} className="input" />
      </div>
      <p className="text-xs text-slate-500 sm:col-span-3">Les comptes sont nommés automatiquement (IPRoyal-01, IPRoyal-02…). Chaque clé est chiffrée en base et son solde est lu tout de suite. Une clé déjà enregistrée est ignorée. Pour ProxyWing, mettez une priorité haute (ex. 100) pour qu&apos;il ne serve qu&apos;en secours.</p>
    </SubmitForm>
  );
}
