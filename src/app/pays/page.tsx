import { CountryExplorer } from "@/components/CountryExplorer";
import { explorerCountries } from "@/lib/catalog";
import { getCatalog } from "@/lib/catalog-server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Pays et villes disponibles", description: "Tous les pays et toutes les villes où prendre une IP fixe, avec le stock en direct." };

export default async function Countries() {
  const cat = await getCatalog();
  const countries = explorerCountries(cat);
  const inStock = countries.filter((c) => c.inStock);
  const cities = inStock.reduce((n, c) => n + c.cities.length, 0);
  return (
    <div className="brushed"><div className="mx-auto max-w-[1200px] px-5 pt-14 pb-24">
      <h1 className="big-title">Pays et villes disponibles</h1>
      <p className="mt-3 mb-10 text-[17px] text-slate-600">{inStock.length} pays et {cities} villes en stock, mis à jour en direct.</p>
      <CountryExplorer countries={countries} />
    </div></div>
  );
}
