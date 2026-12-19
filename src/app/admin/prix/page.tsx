import { PricesForm } from "@/components/AdminForms";
import { Section } from "@/components/AdminUi";
import { PageTitle } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getCatalog } from "@/lib/catalog-server";
import { cityPrice, cleanPrice, durationLabel, planPrice } from "@/lib/pricing";
import { getPrices } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PricesPage() {
  await requireAdmin();
  const [prices, cat] = await Promise.all([getPrices(), getCatalog()]);
  return (
    <div className="space-y-8">
      <PageTitle title="Prix de vente" sub="Le site affiche les nouveaux prix tout de suite." />
      <Section title="Par durée">
        <PricesForm rows={cat.plans.map((p) => ({ days: p.days, label: durationLabel(p.days), price: planPrice(prices, p.days), city: cityPrice(prices, p.days), clean: cleanPrice(prices, p.days), usd: p.priceUsd }))} />
      </Section>
    </div>
  );
}
