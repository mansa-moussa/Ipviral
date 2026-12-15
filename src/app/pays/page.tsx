import Link from "next/link";
import { getCatalog } from "@/lib/catalog-server";
import { BRAND } from "@/lib/brand";

export const dynamic = "force-dynamic";
export const metadata = { title: `Pays et villes disponibles — ${BRAND}` };

export default async function Countries() {
  const cat = await getCatalog();
  const inStock = cat.countries.filter((c) => c.inStock).length;
  return (
    <div className="mx-auto max-w-6xl px-5 py-16">
      <h1 className="text-3xl font-bold tracking-tight md:text-4xl">Pays et villes disponibles</h1>
      <p className="mt-3 text-slate-500">
        {inStock} pays en stock sur {cat.countries.length}. Mis à jour en direct
        {cat.source === "live" ? ` (dernière lecture : ${new Date(cat.fetchedAt).toLocaleString("fr-FR", { timeZone: "Africa/Douala" })})` : ""}.
      </p>
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cat.countries.map((c) => {
          const cities = c.cities.filter((x) => x.inStock);
          return (
            <div key={c.code} className={`rounded-2xl border border-slate-200 p-5 ${c.inStock ? "" : "bg-slate-50"}`}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={`code-badge ${c.inStock ? "" : "bg-slate-300"}`}>{c.code.slice(0, 2)}</span>
                  <h2 className="font-semibold">{c.name}</h2>
                </div>
                {c.inStock ? (
                  <Link href={`/dashboard/buy?country=${c.code}`} className="text-sm font-semibold text-brand hover:underline">Choisir</Link>
                ) : (
                  <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-600">Rupture</span>
                )}
              </div>
              <p className="mt-3 text-[13px] text-slate-500">
                {c.inStock ? (cities.length ? cities.map((x) => x.name).join(", ") : "Ville au hasard uniquement") : "Bientôt de retour"}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
