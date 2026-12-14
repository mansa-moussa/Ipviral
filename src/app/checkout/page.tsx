import { checkoutAction } from "@/app/actions";
import { SubmitForm } from "@/components/SubmitForm";
import { requireUser } from "@/lib/auth";
import { country, isCity, isCountry, isDuration } from "@/lib/catalog";
import { formatFcfa, quote } from "@/lib/pricing";
import { getSurcharges } from "@/lib/settings";
import { redirect } from "next/navigation";

export default async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser(`/checkout?${new URLSearchParams(sp)}`);
  const c = sp.country, qty = Number(sp.quantity), m = Number(sp.months);
  const city = sp.city || "";
  const clean = sp.clean === "1";
  if (!c || !isCountry(c) || !isDuration(m) || !(qty >= 1 && qty <= 20) || !isCity(c, city)) redirect("/#tarifs");
  const q = quote(qty, m, { city: !!city, clean }, await getSurcharges());
  const ct = country(c)!;

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="mb-4 text-2xl font-bold">Récapitulatif</h1>
      <div className="card space-y-3">
        <Row k="Produit" v="Proxy ISP statique dédié (HTTP + SOCKS5)" />
        <Row k="Pays" v={`${ct.flag} ${ct.name}`} />
        <Row k="Ville" v={city || "Au hasard"} />
        {clean && <Row k="Type" v="IP vierge 0 % Fraud Score (livraison sous 24h)" />}
        <Row k="Quantité" v={`${qty} IP`} />
        <Row k="Durée" v={`${m} mois`} />
        <Row k="Sous-total" v={formatFcfa(q.subtotal)} />
        {q.discount > 0 && <Row k="Remise volume" v={`− ${formatFcfa(q.discount)}`} />}
        {q.cityFee > 0 && <Row k="Option ville" v={`+ ${formatFcfa(q.cityFee)}`} />}
        {q.cleanFee > 0 && <Row k="Option IP vierge" v={`+ ${formatFcfa(q.cleanFee)}`} />}
        <div className="flex justify-between border-t border-slate-800 pt-3 text-lg font-bold"><span>Total</span><span>{formatFcfa(q.total)}</span></div>
        <SubmitForm action={checkoutAction} submit={`Payer ${formatFcfa(q.total)}`} className="pt-2">
          <input type="hidden" name="country" value={c} />
          <input type="hidden" name="quantity" value={qty} />
          <input type="hidden" name="months" value={m} />
          <input type="hidden" name="city" value={city} />
          <input type="hidden" name="clean" value={clean ? "1" : ""} />
        </SubmitForm>
        <p className="text-center text-xs text-slate-500">Vous serez redirigé vers le guichet sécurisé (Mobile Money ou carte).</p>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4 text-sm"><span className="text-slate-400">{k}</span><span className="text-right">{v}</span></div>;
}
