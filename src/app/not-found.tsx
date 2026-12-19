import Link from "next/link";
import { Globe } from "@/components/Globe";
import { getCatalog } from "@/lib/catalog-server";

export const metadata = { title: "Page introuvable" };

export default async function NotFound() {
  const codes = (await getCatalog()).countries.filter((c) => c.inStock).map((c) => c.code);
  return (
    <div className="mx-auto grid max-w-[1100px] items-center gap-10 px-5 py-16 md:grid-cols-2">
      <div>
        <h1 className="hero-title">Cette adresse n&apos;existe pas.</h1>
        <p className="mt-4 text-[17px] leading-7 text-slate-600">La page a changé de place ou le lien est incomplet. Vos IP, elles, sont toujours là.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Link href="/" className="btn-primary h-12 px-6 text-base">Retour à l&apos;accueil</Link><Link href="/dashboard" className="btn-ghost h-12 px-6 text-base">Mon compte</Link></div>
      </div>
      <Globe codes={codes} className="mx-auto w-full max-w-[460px]" />
    </div>
  );
}
