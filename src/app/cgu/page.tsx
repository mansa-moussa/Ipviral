import Link from "next/link";
import { Legal } from "@/components/Legal";
import { BRAND } from "@/lib/brand";

export const metadata = { title: "Conditions d'utilisation" };

export default function CGU() {
  return (
    <Legal title="Conditions d'utilisation" updated="19 décembre 2026">
      <h2>1. Objet</h2>
      <p>{BRAND} fournit l&apos;accès à des proxies ISP statiques dédiés (HTTP et SOCKS5), pour la durée choisie à la commande (24 heures, 30, 60 ou 90 jours selon disponibilité), payables en FCFA.</p>
      <h2>2. Usages interdits</h2>
      <p>Il est strictement interdit d&apos;utiliser les proxies pour : toute activité illégale ; l&apos;envoi de spam ou de messages non sollicités ; le phishing ou l&apos;usurpation d&apos;identité ; la fraude bancaire, la fraude à la carte ou aux moyens de paiement ; le piratage, les attaques par déni de service ou l&apos;accès non autorisé à des systèmes ; la diffusion de contenus illicites.</p>
      <p><b>Tout manquement entraîne la coupure immédiate du service, sans préavis ni remboursement</b>, et peut donner lieu à un signalement aux autorités compétentes.</p>
      <h2>3. Règles des plateformes tierces</h2>
      <p>Le client s&apos;engage à respecter les conditions des plateformes qu&apos;il utilise (TikTok, YouTube, etc.). Les proxies ne doivent pas servir à fausser son pays de résidence pour accéder à un programme de monétisation, de rémunération ou de paiement réservé à d&apos;autres pays, ni à contourner une suspension. {BRAND} ne garantit pas l&apos;absence de restriction ou de bannissement, qui dépendent aussi du contenu, du comportement et de l&apos;appareil du client.</p>
      <h2>4. Livraison</h2>
      <p>Les identifiants sont délivrés automatiquement après confirmation du paiement, généralement en moins de 2 minutes. En cas de retard technique, la livraison est relancée automatiquement et le support est notifié.</p>
      <h2>5. Durée et renouvellement</h2>
      <p>L&apos;accès est valable pour la durée achetée. Un rappel est envoyé 3 jours avant l&apos;expiration. Sans renouvellement, l&apos;IP est désactivée et peut être réattribuée ; il n&apos;est alors plus garanti de la récupérer.</p>
      <h2>6. Garantie de remplacement</h2>
      <p>Voir la <Link href="/remboursement">politique de remboursement</Link> : un remplacement gratuit par commande d&apos;IP, pendant 24 heures après l&apos;achat.</p>
      <h2>7. Responsabilité</h2>
      <p>Le client est seul responsable de l&apos;usage qu&apos;il fait des proxies et du respect des conditions des plateformes tierces. {BRAND} ne garantit pas l&apos;acceptation d&apos;une IP par une plateforme tierce donnée au-delà de la garantie de remplacement.</p>
      <h2>8. Données personnelles</h2>
      <p>Voir la <Link href="/confidentialite">politique de confidentialité</Link>.</p>
      <h2>9. Compte et sécurité</h2>
      <p>Le client garde son mot de passe et ses codes de secours pour lui. Il prévient le <Link href="/support">support</Link> dès qu&apos;il constate une connexion qu&apos;il ne reconnaît pas. Il peut supprimer son compte à tout moment depuis ses paramètres.</p>
    </Legal>
  );
}
