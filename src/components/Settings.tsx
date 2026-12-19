import Link from "next/link";
import { Icon, IconBadge, type IconName } from "./ui";

/** Page de réglage : lien de retour, titre, un seul sujet. */
export function SettingPage({ title, intro, wide = false, children }: { title: string; intro?: React.ReactNode; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={`space-y-6 ${wide ? "max-w-3xl" : "max-w-xl"}`}>
      <Link href="/dashboard/compte" className="inline-flex items-center gap-1.5 text-[15px] text-muted hover:text-fg"><Icon name="back" size={16} />Paramètres</Link>
      <div>
        <h1 className="page-title">{title}</h1>
        {intro && <p className="mt-2 text-[15px] leading-6 text-muted">{intro}</p>}
      </div>
      {children}
    </div>
  );
}

export function SettingGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="section-title mb-3">{title}</h2>
      <div className="panel divide-y divide-line py-0 sm:py-0">{children}</div>
    </section>
  );
}

/** Une ligne de réglage : ce que c'est, la valeur actuelle, l'action à droite. */
export function SettingRow({ icon, title, value, badge, href, action = "Modifier", children }: {
  icon: IconName; title: string; value: React.ReactNode; badge?: React.ReactNode; href?: string; action?: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-5">
      <IconBadge name={icon} size={40} />
      <div className="min-w-0 flex-[1_1_130px]">
        <p className="flex flex-wrap items-center gap-2 text-base font-semibold">{title}{badge}</p>
        <p className="mt-0.5 text-[15px] leading-5 break-words text-muted">{value}</p>
      </div>
      {children}
      {href && <Link href={href} aria-label={`${action} : ${title}`} className="btn-ghost">{action}</Link>}
    </div>
  );
}
