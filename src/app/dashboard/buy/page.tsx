import { OrderConfigurator } from "@/components/OrderConfigurator";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { findCity, findCountry, findPlan, MAX_QTY } from "@/lib/catalog";
import { getCatalog } from "@/lib/catalog-server";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function Buy({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireUser(`/dashboard/buy?${new URLSearchParams(sp)}`);
  const [cat, prices] = await Promise.all([getCatalog(), getPrices()]);
  const wanted = findCountry(cat, sp.country ?? "");
  const country = wanted?.inStock ? wanted : cat.countries.find((c) => c.inStock) ?? cat.countries[0];
  const days = Number(sp.days);
  const init = {
    country: country.code,
    city: findCity(country, sp.city)?.inStock ? sp.city : "",
    quantity: Math.min(MAX_QTY, Math.max(1, Math.round(Number(sp.quantity)) || 1)),
    days: findPlan(cat, days) ? days : (findPlan(cat, 30)?.days ?? cat.plans[0].days),
    clean: sp.clean === "1",
  };
  return (
    <div className="space-y-6">
      <PageTitle title="Acheter des proxies ISP" sub="IP fixes dédiées · HTTP et SOCKS5 · bande passante illimitée · remplacement gratuit 24 h" />
      <OrderConfigurator countries={cat.countries} plans={cat.plans} prices={prices} init={init} />
    </div>
  );
}
