import { getCatalog } from "@/lib/catalog-server";
import { Globe } from "./Globe";

/** Pages de connexion : le formulaire à gauche, le globe à droite sur grand écran. */
export async function AuthShell({ children }: { children: React.ReactNode }) {
  const cat = await getCatalog();
  const codes = cat.countries.filter((c) => c.inStock).map((c) => c.code);
  return (
    <div className="brushed"><div className="mx-auto grid min-h-[calc(100dvh-72px)] max-w-[1200px] items-start gap-16 px-5 py-10 sm:py-14 lg:items-center lg:grid-cols-[460px_1fr]">
      <div className="panel mx-auto w-full max-w-[460px] sm:!p-8">{children}</div>
      <div className="hidden min-w-0 lg:block">
        <Globe codes={codes} className="mx-auto w-full max-w-[600px]" />
        <p className="mt-2 text-center text-[15px] text-slate-600">{codes.length} pays en stock en ce moment</p>
      </div>
    </div></div>
  );
}

export function AuthTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <>
      <h1 className="page-title">{title}</h1>
      {children && <p className="mt-2 text-[15px] leading-6 text-slate-600">{children}</p>}
    </>
  );
}
