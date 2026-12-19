import Link from "next/link";
import { Legal } from "@/components/Legal";

export const metadata = { title: "Politique de confidentialité" };

export default function Privacy() {
  return (
    <Legal title="Politique de confidentialité" updated="19 décembre 2026">
      <h2>Ce que nous gardons</h2>
      <ul>
        <li>Votre email, et si vous les renseignez, votre nom et votre pays.</li>
        <li>Votre mot de passe sous forme d&apos;empreinte : nous ne pouvons pas le lire.</li>
        <li>Vos commandes, leurs montants et les IP livrées.</li>
        <li>Vos connexions (date, adresse IP, type d&apos;appareil) pendant 12 mois, pour protéger votre compte.</li>
        <li>Vos messages au support.</li>
      </ul>
      <h2>Ce que nous ne voyons pas</h2>
      <p>Le paiement se fait chez notre partenaire Moneroo. Nous ne recevons ni votre code Mobile Money, ni votre numéro de carte. Nous recevons seulement le résultat du paiement et son montant.</p>
      <h2>Pourquoi</h2>
      <p>Pour livrer vos IP, vous prévenir avant leur expiration, répondre à vos messages, empêcher la fraude et tenir notre comptabilité. Nous ne vendons pas vos données et nous n&apos;affichons pas de publicité.</p>
      <h2>Qui y a accès</h2>
      <ul>
        <li>Render héberge le site et la base de données, à Francfort en Allemagne.</li>
        <li>Moneroo reçoit votre email et le montant pour traiter le paiement.</li>
        <li>Notre service d&apos;envoi d&apos;emails reçoit votre adresse et le contenu du message.</li>
        <li>Google, seulement si vous choisissez de vous connecter avec Google.</li>
      </ul>
      <p>Nos fournisseurs d&apos;IP reçoivent le pays, la ville et la durée demandés, jamais votre nom ni votre email. Quand vous choisissez un mot de passe, nous vérifions auprès du service Have I Been Pwned s&apos;il a déjà fuité : seuls les cinq premiers caractères de son empreinte sont envoyés.</p>
      <h2>Cookies</h2>
      <p>Nous utilisons uniquement des cookies nécessaires : votre session, la connexion avec Google et votre choix d&apos;apparence. Aucun cookie publicitaire ou de mesure d&apos;audience.</p>
      <h2>Vos droits</h2>
      <p>Vous pouvez corriger vos informations et supprimer votre compte depuis vos <Link href="/dashboard/compte">paramètres</Link>. La suppression efface vos données personnelles ; les commandes restent dans notre comptabilité sans votre nom ni votre email. Pour recevoir une copie de vos données, écrivez au <Link href="/support">support</Link>.</p>
    </Legal>
  );
}
