"use client";

import { adminCompleteReplacementAction, adminDeliverManualAction, adminSetPricesAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

export function PricesForm({ plans, city, clean }: { plans: { days: number; label: string; price: number; usd: number }[]; city: number; clean: number }) {
  return (
    <SubmitForm action={adminSetPricesAction} submit="Enregistrer les prix" className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.days}>
            <label className="label" htmlFor={`plan-${p.days}`}>{p.label} (F / IP)</label>
            <input id={`plan-${p.days}`} name={`plan_${p.days}`} type="number" min={0} step={50} defaultValue={p.price} className="input" />
            <p className="mt-1 text-xs text-slate-500">IPRoyal : {p.usd.toFixed(2)} $</p>
          </div>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="label" htmlFor="s-city">Choix de la ville (F / IP / 30 jours)</label><input id="s-city" name="city" type="number" min={0} step={50} defaultValue={city} className="input" /></div>
        <div><label className="label" htmlFor="s-clean">IP vierge 0 % Fraud Score (F / IP / 30 jours)</label><input id="s-clean" name="clean" type="number" min={0} step={50} defaultValue={clean} className="input" /></div>
      </div>
    </SubmitForm>
  );
}

function Fields({ id }: { id: string }) {
  const f = (name: string, label: string, type = "text", required = true) => (
    <div><label className="label" htmlFor={`${id}-${name}`}>{label}</label><input id={`${id}-${name}`} name={name} type={type} required={required} className="input" /></div>
  );
  return (
    <>
      {f("ipAddress", "Adresse IP")}{f("httpPort", "Port HTTP", "number")}{f("socksPort", "Port SOCKS5", "number")}
      {f("username", "Utilisateur")}{f("password", "Mot de passe")}{f("ref", "Réf. fournisseur (optionnel)", "text", false)}
    </>
  );
}

export function DeliverForm({ orderId }: { orderId: string }) {
  return (
    <SubmitForm action={adminDeliverManualAction} submit="Livrer cette IP au client" className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="orderId" value={orderId} />
      <Fields id={orderId} />
    </SubmitForm>
  );
}

export function ReplaceForm({ requestId }: { requestId: string }) {
  return (
    <SubmitForm action={adminCompleteReplacementAction} submit="Envoyer la nouvelle IP au client" className="grid gap-3 sm:grid-cols-3">
      <input type="hidden" name="requestId" value={requestId} />
      <Fields id={requestId} />
    </SubmitForm>
  );
}
