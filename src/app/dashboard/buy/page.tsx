import { OrderConfigurator } from "@/components/OrderConfigurator";
import { requireUser } from "@/lib/auth";
import { isCity, isCountry, isDuration, type Duration } from "@/lib/catalog";
import { getSurcharges } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Buy({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser(`/dashboard/buy?${new URLSearchParams(sp)}`);
  const country = sp.country && isCountry(sp.country) ? sp.country : "US";
  const months = Number(sp.months);
  const quantity = Math.min(20, Math.max(1, Math.round(Number(sp.quantity)) || 1));
  const init = {
    country,
    city: sp.city && isCity(country, sp.city) ? sp.city : "",
    quantity,
    months: (isDuration(months) ? months : 3) as Duration,
    clean: sp.clean === "1",
  };
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Acheter des proxies ISP</h1>
        <p className="text-sm text-slate-400">IP statiques dédiées · HTTP & SOCKS5 · bande passante illimitée · remplacement gratuit 24h</p>
      </div>
      <OrderConfigurator surcharges={await getSurcharges()} init={init} />
    </div>
  );
}
