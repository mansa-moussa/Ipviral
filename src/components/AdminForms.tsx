"use client";

import { adminDeliverManualAction, adminSetSurchargesAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

export function SurchargesForm({ city, clean }: { city: number; clean: number }) {
  return (
    <SubmitForm action={adminSetSurchargesAction} submit="Enregistrer les prix" className="grid gap-3 sm:grid-cols-3">
      <div><label className="label" htmlFor="s-city">Choix de la ville (F / IP / mois)</label><input id="s-city" name="city" type="number" min={0} step={50} defaultValue={city} className="input" /></div>
      <div><label className="label" htmlFor="s-clean">IP vierge 0 % Fraud Score (F / IP / mois)</label><input id="s-clean" name="clean" type="number" min={0} step={50} defaultValue={clean} className="input" /></div>
      <div className="self-end" />
    </SubmitForm>
  );
}

export function DeliverForm({ orderId }: { orderId: string }) {
  const f = (name: string, label: string, type = "text", required = true) => (
    <div><label className="label" htmlFor={`${orderId}-${name}`}>{label}</label><input id={`${orderId}-${name}`} name={name} type={type} required={required} className="input" /></div>
  );
  return (
    <SubmitForm action={adminDeliverManualAction} submit="Livrer cette IP au client" className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="orderId" value={orderId} />
      {f("ipAddress", "Adresse IP")}{f("httpPort", "Port HTTP", "number")}{f("socksPort", "Port SOCKS5", "number")}
      {f("username", "Utilisateur")}{f("password", "Mot de passe")}{f("ref", "Réf. fournisseur (optionnel)", "text", false)}
    </SubmitForm>
  );
}
