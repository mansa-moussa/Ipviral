"use client";

import { useState } from "react";
import { adminAssignVipAction } from "@/app/actions";
import { Combobox } from "./Combobox";
import { SubmitForm } from "./SubmitForm";

export function VipForm({ countries }: { countries: { code: string; name: string }[] }) {
  const [country, setCountry] = useState(countries[0]?.code ?? "");
  const f = (name: string, label: string, type = "text") => (
    <div><label className="label" htmlFor={name}>{label}</label><input id={name} name={name} type={type} required={name !== "providerRef"} className="input" /></div>
  );
  return (
    <SubmitForm action={adminAssignVipAction} submit="Attribuer l'IP" className="grid gap-3 sm:grid-cols-2">
      {f("email", "Email du client", "email")}
      <Combobox name="countryCode" label="Pays" options={countries.map((c) => ({ value: c.code, label: c.name, flag: c.code }))} value={country} onChange={setCountry} placeholder="Choisir un pays" search="Rechercher un pays" empty="Aucun pays trouvé." />
      {f("ipAddress", "Adresse IP")}{f("httpPort", "Port HTTP", "number")}{f("socksPort", "Port SOCKS5", "number")}
      {f("username", "Utilisateur")}{f("password", "Mot de passe")}{f("expiresAt", "Expiration", "date")}
      {f("providerRef", "Réf. fournisseur secondaire (optionnel)")}
      <div className="sm:col-span-2" />
    </SubmitForm>
  );
}
