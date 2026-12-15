"use client";

import { adminAssignVipAction } from "@/app/actions";
import { SubmitForm } from "./SubmitForm";

export function VipForm({ countries }: { countries: { code: string; name: string }[] }) {
  const f = (name: string, label: string, type = "text") => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} type={type} required={name !== "providerRef"} className="input" /></div>
  );
  return (
    <SubmitForm action={adminAssignVipAction} submit="Attribuer l'IP VIP" className="grid gap-3 sm:grid-cols-2">
      {f("email", "Email du client", "email")}
      <div><label className="label" htmlFor="countryCode">Pays</label>
        <select id="countryCode" name="countryCode" className="input">{countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      </div>
      {f("ipAddress", "Adresse IP")}{f("httpPort", "Port HTTP", "number")}{f("socksPort", "Port SOCKS5", "number")}
      {f("username", "Utilisateur")}{f("password", "Mot de passe")}{f("expiresAt", "Expiration", "date")}
      {f("providerRef", "Réf. fournisseur secondaire (optionnel)")}
      <div className="sm:col-span-2" />
    </SubmitForm>
  );
}
