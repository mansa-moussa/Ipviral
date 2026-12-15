import { BRAND } from "@/lib/brand";

export const metadata = { title: `CGU | ${BRAND}` };

export default function CGU() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-5 py-16 text-[15px] leading-relaxed text-slate-600 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">
      <h1 className="text-3xl font-bold tracking-tight text-ink">Conditions Générales d&apos;Utilisation</h1>
      <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Modèle à faire relire par un juriste avant la mise en ligne (raison sociale, siège, juridiction compétente, droit applicable).</p>
      <h2>1. Objet</h2>
      <p>{BRAND} fournit l&apos;accès à des proxies ISP statiques dédiés (HTTP et SOCKS5), pour la durée choisie à la commande (24 heures, 30, 60 ou 90 jours selon disponibilité), payables en FCFA.</p>
      <h2>2. Usages interdits</h2>
      <p>Il est strictement interdit d&apos;utiliser les proxies pour : toute activité illégale ; l&apos;envoi de spam ou de messages non sollicités ; le phishing ou l&apos;usurpation d&apos;identité ; la fraude bancaire, la fraude à la carte ou aux moyens de paiement ; le piratage, les attaques par déni de service ou l&apos;accès non autorisé à des systèmes ; la diffusion de contenus illicites.</p>
      <p><b>Tout manquement entraîne la coupure immédiate du service, sans préavis ni remboursement</b>, et peut donner lieu à un signalement aux autorités compétentes.</p>
      <h2>2 bis. Règles des plateformes tierces</h2>
      <p>Le client s&apos;engage à respecter les conditions des plateformes qu&apos;il utilise (TikTok, YouTube, etc.). Les proxies ne doivent pas servir à fausser son pays de résidence pour accéder à un programme de monétisation, de rémunération ou de paiement réservé à d&apos;autres pays, ni à contourner une suspension. {BRAND} ne garantit pas l&apos;absence de restriction ou de bannissement, qui dépendent aussi du contenu, du comportement et de l&apos;appareil du client.</p>
      <h2>3. Livraison</h2>
      <p>Les identifiants sont délivrés automatiquement après confirmation du paiement, généralement en moins de 2 minutes. En cas de retard technique, la livraison est relancée automatiquement et le support est notifié.</p>
      <h2>4. Durée et renouvellement</h2>
      <p>L&apos;accès est valable pour la durée achetée. Un rappel est envoyé 3 jours avant l&apos;expiration. Sans renouvellement, l&apos;IP est désactivée et peut être réattribuée ; il n&apos;est alors plus garanti de la récupérer.</p>
      <h2>5. Garantie de remplacement</h2>
      <p>Voir la Politique de remboursement : un remplacement gratuit par commande d&apos;IP, pendant 24 heures après l&apos;achat.</p>
      <h2>6. Responsabilité</h2>
      <p>Le client est seul responsable de l&apos;usage qu&apos;il fait des proxies et du respect des conditions des plateformes tierces. {BRAND} ne garantit pas l&apos;acceptation d&apos;une IP par une plateforme tierce donnée au-delà de la garantie de remplacement.</p>
      <h2>7. Données personnelles</h2>
      <p>Nous conservons l&apos;email, l&apos;historique de commandes et de paiements nécessaires à la fourniture du service et aux obligations légales.</p>
    </article>
  );
}
