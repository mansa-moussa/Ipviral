import Link from "next/link";
import { PageTitle } from "@/components/ui";
import { requireUser } from "@/lib/auth";

export const metadata = { title: "Guide de démarrage" };

export default async function Guide() {
  await requireUser("/dashboard/guide");
  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle title="Guide de démarrage" sub="Connecter votre IP en quelques minutes, sur téléphone ou sur PC." />

      <Block id="identifiants" n={1} title="Récupérez vos identifiants">
        <p>Ouvrez <Link href="/dashboard/proxies" className="font-medium text-brand">Mes proxies</Link>. Chaque IP affiche quatre informations : l&apos;adresse IP, le port, l&apos;utilisateur et le mot de passe.</p>
        <p>Le bouton « Copier » donne tout d&apos;un coup au format <Code>ip:port:utilisateur:motdepasse</Code>. Choisissez HTTP ou SOCKS5 en haut de la page : le port change selon le protocole.</p>
      </Block>

      <Block id="iphone" n={2} title="Sur iPhone (TikTok) avec Super Proxy ou Shadowrocket">
        <Steps items={[
          "Installez l'application depuis l'App Store.",
          "Ajoutez un nouveau proxy et choisissez le type HTTP ou SOCKS5.",
          "Renseignez le serveur (l'adresse IP), le port, l'utilisateur et le mot de passe.",
          "Enregistrez, puis activez la connexion. Acceptez l'ajout de la configuration VPN demandée par iOS.",
          "Vérifiez votre IP dans Safari, puis ouvrez TikTok.",
        ]} />
      </Block>

      <Block id="pc" n={3} title="Sur PC (YouTube) avec AdsPower, GoLogin, Multilogin ou Dolphin Anty">
        <Steps items={[
          "Créez un nouveau profil de navigateur.",
          "Dans la partie Proxy, choisissez HTTP ou SOCKS5.",
          "Collez la ligne ip:port:utilisateur:motdepasse si l'outil l'accepte, sinon remplissez chaque champ.",
          "Cliquez sur « Vérifier » ou « Check proxy » : le pays affiché doit être celui de votre IP.",
          "Ouvrez le profil et connectez-vous à votre compte YouTube depuis ce profil uniquement.",
        ]} />
      </Block>

      <Block id="conseils" n={4} title="Bonnes pratiques">
        <Steps items={[
          "Une IP par compte : ne partagez pas la même IP entre plusieurs comptes.",
          "Gardez toujours la même IP pour un même compte. Prolongez-la avant son expiration pour la conserver.",
          "Réglez la langue et le fuseau horaire de l'appareil ou du profil sur le pays de l'IP.",
          "Ne vous connectez pas au même compte sans le proxy, depuis votre connexion habituelle.",
        ]} />
      </Block>

      <Block id="probleme" n={5} title="Un problème avec votre IP ?">
        <p>Pendant les 24 heures qui suivent l&apos;achat, le bouton « Remplacer l&apos;IP » de <Link href="/dashboard/proxies" className="font-medium text-brand">Mes proxies</Link> vous donne une nouvelle IP gratuitement, une fois par commande.</p>
      </Block>
    </div>
  );
}

function Block({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-24 space-y-3 text-[15px] leading-relaxed text-slate-700">
      <h2 className="flex items-center gap-3 font-semibold text-ink">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">{n}</span>{title}
      </h2>
      {children}
    </section>
  );
}

function Steps({ items }: { items: string[] }) {
  return <ol className="list-decimal space-y-1.5 pl-5">{items.map((t) => <li key={t}>{t}</li>)}</ol>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[13px]">{children}</code>;
}
