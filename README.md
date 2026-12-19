# IPviral — MVP vente de proxies ISP statiques (FCFA / Mobile Money)

Next.js 15 (App Router) · Tailwind 4 · Prisma 6 / PostgreSQL · Moneroo · IPRoyal + ProxyWing (pool multi-comptes) · Resend.

## Mise en ligne (Render, en un clic)

1. Ouvrir **https://render.com/deploy?repo=https://github.com/mansa-moussa/ipviral** (connecté à Render avec GitHub).
2. Renseigner `ADMIN_EMAILS` avec votre email, puis **Apply**. Render crée le site + la base PostgreSQL (≈ 5 min).
3. Liens : site client `https://<service>.onrender.com`, espace client `/dashboard`, back-office `/admin`.
4. S'inscrire sur le site avec l'email mis dans `ADMIN_EMAILS` : ce compte devient administrateur.

Le site démarre en **mode démo** (bandeau jaune, paiements et proxies simulés). Les tâches quotidiennes
(rappels J-3, expirations, soldes) se déclenchent automatiquement avec le trafic, au plus une fois par 20 h ;
pour un horaire fixe, ajouter un Cron Job Render appelant `GET /api/cron/daily` avec `Authorization: Bearer $CRON_SECRET`.

### Passer en production réelle
Dans Render → service `ipviral` → Environment :
- `DEMO_MODE` = `false`, `PAYMENT_PROVIDER` = `moneroo`, `MONEROO_SECRET_KEY`, `MONEROO_WEBHOOK_SECRET`
  (URL du webhook à déclarer chez Moneroo : `https://<site>/api/webhooks/payment`) ;
- `RESEND_API_KEY` ou `BREVO_API_KEY`, avec `EMAIL_FROM` (expéditeur validé) : indispensable pour les codes, le mot de passe oublié et la livraison ; `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (optionnel) ;
- variables IPRoyal / ProxyWing (voir `.env.example`), puis dans `/admin` : désactiver les comptes `*-Demo`
  et ajouter les vrais comptes avec leurs clés API.
- Plan payant recommandé : l'offre gratuite met le site en veille (≈ 50 s au réveil) et la base gratuite expire après 30 jours.

## Démarrage local (tout est simulé, aucune clé requise)

```bash
cp .env.example .env        # renseigner DATABASE_URL, AUTH_SECRET (32+ car.), CRON_SECRET
npm install
npx prisma migrate dev
npm run seed:dev            # 3 comptes fournisseurs simulés (IPRoyal-01 3 $, IPRoyal-02 0 $, ProxyWing 50 $)
npm run dev                 # http://localhost:3000
npm run make-admin vous@exemple.com
npm test
```
Avec `PAYMENT_PROVIDER=mock` et des comptes dont la clé est `mock:<solde>[:<coût>]`, le paiement passe par la page `/mock-pay/…`,
qui appelle le vrai webhook signé. `MOCK_PROVIDER_FAIL=1` simule une panne fournisseur.
Les emails sont affichés dans la console si `RESEND_API_KEY` est vide.

## Architecture

| Fichier | Rôle |
|---|---|
| `src/lib/pricing.ts` | Grille tarifaire + remises volume (testée) — prix toujours recalculé côté serveur |
| `src/lib/orders.ts` | Checkout, confirmation de paiement idempotente, livraison reprenable, remplacement 24h |
| `src/lib/cron.ts` | Rappel J-3, expiration, relance des livraisons échouées, alerte solde < 20 $ |
| `src/lib/payments/*` | Adaptateurs passerelle (`moneroo`, `mock`) |
| `src/lib/providers/index.ts` | **Routeur multi-comptes** : réservation atomique du solde, bascule, désactivation/réactivation auto |
| `src/lib/providers/{iproyal,proxywing,mock}.ts` | Un client par compte (clé API déchiffrée à la volée) |
| `src/lib/crypto.ts` | Chiffrement AES-256-GCM des clés API (`ENCRYPTION_KEY`) |
| `src/app/api/auth/google/*` | Connexion Google (OAuth, state anti-CSRF, PKCE, association protégée) |
| `src/lib/auth.ts`, `src/lib/security/*` | Sessions révocables en base, codes par email, double authentification, règles de mot de passe |
| `src/app/auth-actions.ts`, `src/app/account-actions.ts` | Connexion, mot de passe oublié, paramètres du compte |
| `src/middleware.ts`, `next.config.ts` | Politique de contenu (CSP) avec jeton par requête, en-têtes de sécurité |
| `src/components/globe-scene.ts` | Globe 3D (three.js), chargé après la page, dessin fixe sans WebGL |
| `src/app/api/webhooks/payment` | Webhook : signature HMAC → journal → re-vérification API → livraison |
| `src/app/api/cron/daily` | Tâche quotidienne (Vercel Cron 08:00 UTC, `Authorization: Bearer $CRON_SECRET`) |

## Routeur multi-comptes fournisseurs

- **Nouvelle IP** : comptes actifs triés par `priority` croissante. Le coût estimé (`costPerIpMonthUsd × mois`) est
  **réservé atomiquement** sur le solde avant l'appel API (deux commandes simultanées ne peuvent pas vider le même compte),
  puis régularisé avec le coût réel. Échec « solde insuffisant » ou « clé refusée » → compte désactivé + compte suivant ;
  « stock indisponible » ou autre erreur → compte suivant sans désactivation.
- **Compte qui ne peut plus payer une IP** → désactivé automatiquement (`autoDisabled`) + email admin. Après une recharge,
  la synchro des soldes (CRON ou bouton admin) le **réactive automatiquement**.
- **Prolongation / remplacement** : toujours via le compte d'origine (`Proxy.providerAccountId`), même désactivé,
  sinon l'IP ne peut pas être conservée. Si ce compte est vide, la commande reste « payée, non livrée » avec le message
  « Rechargez le compte X », puis bouton « Relancer » dans l'admin.

## Choix par rapport au cahier des charges

- **Options payantes** : choix de la ville et IP vierge 0 % Fraud Score, en supplément par IP et par mois (prix modifiables dans `/admin`). Les IP vierges sont livrées par l'admin (section « Livraisons manuelles »), le client est prévenu « sous 24h ».
- **Paiement ≠ livraison** : `fulfillment` (NOT_STARTED/IN_PROGRESS/DONE/FAILED) distinct de `status`. Un client payé
  dont la livraison échoue est visible dans l'admin, relancé par le CRON (3 essais) et relançable manuellement.
- **On ne fait pas confiance au webhook** : après la signature, le statut et le montant sont re-vérifiés via l'API de la passerelle.
- **Idempotence** par mises à jour conditionnelles (`PENDING → PAID`, `replacedCount 0 → 1`) : rejeux concurrents sans double livraison.
- **Achat IP par IP chez ProxyWing**, pour pouvoir prolonger/remplacer chaque IP séparément, avec reprise partielle.
- **Page de retour** : interroge elle-même la passerelle si le webhook est en retard.
- Ajouts au schéma : `ProviderAccount`, `Proxy.providerAccountId` / `externalOrderId`, `Proxy.orderId`, `source`/`isVip`, `reminderSentAt`, `Order.costUsd`, `ReplacementRequest`, `WebhookEvent`.

## À faire avant la production

- [ ] **ProxyWing** : aligner `src/lib/providers/proxywing.ts` sur la doc revendeur (chemins, champs, idempotence, prolongation par IP).
- [ ] **IPRoyal** : branché sur l'API revendeur réelle (catalogue synchronisé, commande, prolongation IP par IP). Pas de remplacement d'IP par API : il se fait à la main depuis l'admin. Faire un premier achat réel de 24 h pour valider.
- [ ] **Moneroo** : revalider champs/statuts/en-tête de signature dans `src/lib/payments/moneroo.ts` ; configurer l'URL du webhook.
- [ ] Google : créer l'identifiant OAuth (redirection `$APP_URL/api/auth/google/callback`) et renseigner `GOOGLE_CLIENT_ID/SECRET`.
- [ ] Faire relire les CGU / politique de remboursement par un juriste.
