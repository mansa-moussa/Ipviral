import { BRAND } from "@/lib/brand";

/** Mise en page commune des textes légaux. */
export function Legal({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <article className="mx-auto max-w-[720px] px-5 pt-14 pb-24 text-base leading-7 text-slate-700 [&_a]:text-brand [&_a]:underline [&_h2]:mt-10 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-6">
      <h1 className="big-title">{title}</h1>
      <p className="text-[15px] text-slate-600">{BRAND}, mis à jour le {updated}</p>
      {children}
    </article>
  );
}
