# ProxyNova — MVP vente de proxies ISP statiques (FCFA / Mobile Money)

Next.js 15 (App Router) · Tailwind 4 · Prisma 6 / PostgreSQL · Moneroo · ProxyWing · Resend.

## Démarrage local (tout est simulé, aucune clé requise)

```bash
cp .env.example .env        # renseigner DATABASE_URL, AUTH_SECRET (32+ car.), CRON_SECRET
npm install
npx prisma migrate dev
npm run dev                 # http://localhost:3000
npm run make-admin vous@exemple.com
npm test
```
Avec `PAYMENT_PROVIDER=mock` et `PROXY_PROVIDER=mock`, le paiement passe par la page `/mock-pay/…`,
qui appelle le vrai webhook signé. `MOCK_PROVIDER_FAIL=1` simule une panne fournisseur.
Les emails sont affichés dans la console si `RESEND_API_KEY` est vide.

## Architecture

| Fichier | Rôle |
|---|---|
| `src/lib/pricing.ts` | Grille tarifaire + remises volume (testée) — prix toujours recalculé côté serveur |
| `src/lib/orders.ts` | Checkout, confirmation de paiement idempotente, livraison reprenable, remplacement 24h |
| `src/lib/cron.ts` | Rappel J-3, expiration, relance des livraisons échouées, alerte solde < 20 $ |
| `src/lib/payments/*` | Adaptateurs passerelle (`moneroo`, `mock`) |
| `src/lib/providers/*` | Adaptateurs fournisseur (`proxywing`, `mock`) |
| `src/app/api/webhooks/payment` | Webhook : signature HMAC → journal → re-vérification API → livraison |
| `src/app/api/cron/daily` | Tâche quotidienne (Vercel Cron 08:00 UTC, `Authorization: Bearer $CRON_SECRET`) |

## Choix par rapport au cahier des charges

- **Paiement ≠ livraison** : `fulfillment` (NOT_STARTED/IN_PROGRESS/DONE/FAILED) distinct de `status`. Un client payé
  dont la livraison échoue est visible dans l'admin, relancé par le CRON (3 essais) et relançable manuellement.
- **On ne fait pas confiance au webhook** : après la signature, le statut et le montant sont re-vérifiés via l'API de la passerelle.
- **Idempotence** par mises à jour conditionnelles (`PENDING → PAID`, `replacedCount 0 → 1`) : rejeux concurrents sans double livraison.
- **Achat IP par IP chez ProxyWing**, pour pouvoir prolonger/remplacer chaque IP séparément, avec reprise partielle.
- **Page de retour** : interroge elle-même la passerelle si le webhook est en retard.
- Ajouts au schéma : `Proxy.orderId`, `source`/`isVip`, `reminderSentAt`, `Order.costUsd`, `ReplacementRequest`, `WebhookEvent`.

## À faire avant la production

- [ ] **ProxyWing** : aligner `src/lib/providers/proxywing.ts` sur la doc revendeur (chemins, champs, idempotence, prolongation par IP).
- [ ] **Moneroo** : revalider champs/statuts/en-tête de signature dans `src/lib/payments/moneroo.ts` ; configurer l'URL du webhook.
- [ ] Connexion Google (champ `googleId` prêt).
- [ ] Rate limiting distribué (Upstash) — l'actuel est en mémoire, par instance.
- [ ] Chiffrer les mots de passe proxy en base (optionnel).
- [ ] Faire relire les CGU / politique de remboursement par un juriste.
