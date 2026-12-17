"use client";

import { adminCompleteReplacementAction, adminDeliverManualAction, adminSetPricesAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

type PriceRow = { days: number; label: string; price: number; city: number; clean: number; usd: number };

/** Un tableau simple : une ligne par durée, chaque case est le montant en FCFA pour une IP. */
export function PricesForm({ rows }: { rows: PriceRow[] }) {
  const cell = (name: string, value: number, label: string) => (
    <input name={name} aria-label={label} type="number" min={0} step={50} defaultValue={value} className="input h-10 w-28" />
  );
  return (
    <SubmitForm action={adminSetPricesAction} submit="Enregistrer les prix" className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="table-clean [&_td]:whitespace-nowrap">
          <thead><tr><th>Durée</th><th>Prix de l&apos;IP</th><th>Ville au choix</th><th>IP vierge</th><th>Crédits IPRoyal</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.days}>
                <td className="font-semibold">{r.label}</td>
                <td>{cell(`plan_${r.days}`, r.price, `Prix ${r.label}`)} F</td>
                <td>+ {cell(`city_${r.days}`, r.city, `Ville au choix ${r.label}`)} F</td>
                <td>+ {cell(`clean_${r.days}`, r.clean, `IP vierge ${r.label}`)} F</td>
                <td className="text-slate-500">{r.usd.toFixed(2)} $</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">Montants pour une IP. Le client paie le prix de l&apos;IP, plus les options qu&apos;il coche. Remise automatique : 11 % dès 3 IP, 17 % dès 5 IP, sur le prix de l&apos;IP.</p>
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
