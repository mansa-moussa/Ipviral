# IPviral : contexte du projet

Site en production : https://ipviral.onrender.com (admin : `/admin`). Déployé sur Render depuis la branche `main` de ce dépôt (déploiement automatique à chaque push).
Stack : Next.js 15 (App Router, server actions), React 19, Tailwind v4, Prisma 6 + PostgreSQL. Migrations écrites à la main dans `prisma/migrations`.

Le propriétaire écrit en français. Répondre en français.

## Le produit
IPviral revend des proxies ISP statiques aux créateurs de contenu (surtout des chaînes faceless en Afrique) qui ciblent l'Allemagne, la France, le Royaume-Uni, les États-Unis, l'Espagne, etc. Paiement en FCFA par Mobile Money et carte via Moneroo.

## Modèle économique (ne pas remettre en question)
- Les IP viennent de comptes revendeur IPRoyal déjà crédités (crédits gratuits, valables 1 an, autant de comptes que nécessaire). Ces crédits ne coûtent rien au propriétaire : ne jamais parler de « coût » ni de « moins cher / plus cher » qu'IPRoyal.
- Le site reprend l'offre IPRoyal à l'identique (44 pays, stock, villes, durées 24 h / 30 / 60 / 90 jours), seuls les prix changent. C'est du dropshipping d'IP.
- ProxyWing sert uniquement de secours quand les comptes IPRoyal sont vides (adaptateur `src/lib/providers/proxywing.ts` encore écrit sans leur documentation).

## Règles de design (demandées explicitement)
- Une seule identité IPviral sur tout le site (demandé par le propriétaire : visiter le site puis se connecter ne doit pas donner l'impression de changer de site). Police Inter Tight, titres à effet métal, cartes à reflet, mots clés et prix en bleu brillant, reflet et lueur au survol des boutons. Styles dans `src/app/globals.css`, sous la classe `.app`.
- Pages publiques (accueil, connexion, pays) : version « métal blanc », fond blanc brossé argent et bleu, avec quelques blocs en métal noir (aperçu de l'espace client, offre la plus choisie, appel final). Logo : « IP » bleu #0A55FF en gras, « VIRAL » bleu nuit #0F172A.
- Espace client et admin : version « métal noir » par défaut, mode clair (métal blanc) au choix (cookie `apparence`, `src/lib/theme.ts`).
- Pays et villes : toujours afficher « En stock » quand c'est le cas (`Stock` dans `src/components/ui.tsx`).
- Aucun emoji. Aucun tiret dans les textes (ils font « IA »).
- Vrais drapeaux via la bibliothèque `flag-icons` (classes `fi fi-xx`), jamais de codes pays en texte seul.
- S'inspirer franchement de la structure d'IPRoyal, Decodo et IPFoxy (tableau de bord, menu à gauche, profil en haut à droite, page d'achat). S'inspirer, pas copier leurs textes ni leur marque.
- Ne rien ajouter que le propriétaire n'a pas demandé (exemples refusés : « Dépensé », « À renouveler sous 7 jours », « Mon espace »). En cas de doute, demander.
- Barre de chargement en haut (`nextjs-toploader`) et boutons avec indicateur (`src/components/Submit.tsx`).

## Fichiers clés
- Prix : `src/lib/pricing.ts`, `src/lib/settings.ts` (prix par durée modifiables dans l'admin).
- Commandes, paiement, livraison : `src/lib/orders.ts`, `src/lib/payments/moneroo.ts`, webhook `src/app/api/webhooks/payment/route.ts`.
- Comptes fournisseurs et bascule : `src/lib/providers/index.ts`, `src/lib/providers/iproyal.ts`.
- Espace client : `src/app/dashboard/*`, `src/components/AppShell.tsx`. Admin : une page par sujet dans `src/app/admin/*`, éléments communs dans `src/components/AdminUi.tsx`.
- Comptes et sécurité : `src/lib/auth.ts` (sessions en base), `src/lib/security/*` (codes, double authentification, mots de passe), `src/app/auth-actions.ts`, `src/app/account-actions.ts`. Toute action sensible passe par `prove()`.
- Longues listes : toujours une recherche (`src/components/Combobox.tsx`) et un affichage par paquets (`ShowMore.tsx`, `Pager`). Jamais toutes les villes affichées d'un coup.
- Globe 3D : `src/components/Globe.tsx`, `src/components/globe-scene.ts`.

## Sécurité
- Ne jamais committer `.env`. Les clés (IPRoyal, ProxyWing, Moneroo) se saisissent dans l'admin ou dans Render, jamais dans le chat ni dans le code.
- Ne jamais afficher de faux avis ou de fausses notes.

## Tâche en cours : refonte du design avec clone-website
1. Installer la compétence : `git clone https://github.com/braxtonROSE4/clone-any-website "$HOME/.claude/skills/clone-website"`, puis suivre son `SKILL.md` (navigateur ego lite, depuis Git Bash).
2. Le propriétaire se connecte lui-même à IPRoyal, Decodo et IPFoxy dans ego lite.
3. Étudier leurs pages publiques et leurs tableaux de bord : structure, composants, espacements, typographie, couleurs, états, mode sombre.
4. Proposer d'abord une maquette ou une liste de changements au propriétaire, puis refaire l'accueil, l'espace client et l'admin d'IPviral.
5. Ne jamais vider les cookies du navigateur (ça déconnecterait le propriétaire de tous ses sites).
