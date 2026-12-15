import { readdir } from "fs/promises";
import path from "path";

const IMG = /\.(png|jpe?g|webp)$/i;

/** Galerie des captures déposées dans public/preuves (masquée tant qu'il n'y en a aucune). */
export async function ProofGallery() {
  let files: string[] = [];
  try {
    files = (await readdir(path.join(process.cwd(), "public", "preuves"))).filter((f) => IMG.test(f)).sort();
  } catch {}
  if (files.length === 0) return null;
  const caption = (f: string) => f.replace(IMG, "").replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ");
  return (
    <section id="resultats" className="scroll-mt-20 border-t border-slate-200 py-24">
      <div className="mx-auto max-w-6xl px-5">
      <h2 className="text-3xl font-bold tracking-tight md:text-4xl">Les résultats des créateurs</h2>
      <p className="mt-3 mb-10 text-slate-500">Captures réelles de statistiques TikTok et YouTube.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {files.map((f) => (
          <figure key={f} className="card overflow-hidden p-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/preuves/${encodeURIComponent(f)}`} alt={caption(f)} loading="lazy" className="w-full object-cover" />
            <figcaption className="p-3 text-sm capitalize text-slate-500">{caption(f)}</figcaption>
          </figure>
        ))}
      </div>
      </div>
    </section>
  );
}
