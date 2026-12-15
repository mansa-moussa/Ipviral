"use client";

import { adminAddAccountAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

export function AccountForm() {
  const f = (name: string, label: string, type = "text", def?: string, step?: string) => (
    <div><label className="label" htmlFor={`acc-${name}`}>{label}</label><input id={`acc-${name}`} name={name} type={type} defaultValue={def} step={step} required className="input" /></div>
  );
  return (
    <SubmitForm action={adminAddAccountAction} submit="Ajouter le compte" className="grid gap-3 sm:grid-cols-3">
      {f("label", "Libellé", "text", undefined)}
      <div><label className="label" htmlFor="acc-provider">Fournisseur</label>
        <select id="acc-provider" name="provider" className="input"><option value="IPROYAL">IPRoyal</option><option value="PROXYWING">ProxyWing</option></select>
      </div>
      {f("apiKey", "Clé API", "password")}
      {f("costPerIpMonthUsd", "Coût 1 IP / 30 jours ($)", "number", "4", "0.01")}
      {f("balanceUsd", "Solde initial estimé ($)", "number", "50", "0.01")}
      {f("lowBalanceUsd", "Seuil d'alerte ($)", "number", "5", "0.01")}
      {f("priority", "Priorité (petit = 1er)", "number", "10")}
      <p className="self-end text-xs text-slate-500 sm:col-span-2">La clé est chiffrée en base. Le solde réel est relu auprès du fournisseur dès l&apos;ajout.</p>
    </SubmitForm>
  );
}
