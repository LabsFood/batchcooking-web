# AGENTS.md

## Ce que c'est

Site public + espace client du service de batch cooking a domicile ("Batch Cooking",
sous l'ombrelle Lab's Food). Next.js App Router : landing marketing (`/`, `/menu`,
`/recettes`, `/chefs`, `/avantage-fiscal`, `/faq`, pages legales) + zone authentifiee
`/espace-client/*` (commandes, menus, messages, reservation, statistiques...).

## Etat actuel

Tous les ecrans lisent l'API reelle (`LF-BackEnd`) : TanStack Query et un client HTTP
type (`lib/api/`), auth Clerk (`lib/auth-context.tsx`, au-dessus de `GET /me`). `proxy.ts`
(Next 16, ex `middleware.ts`) exige une session sur `/espace-client/*` et
`/espace-chef/*`, et relaie PostHog sans les cookies. Plus aucune donnee simulee ; les
premiers temoignages de l'accueil sont dans `lib/temoignages.ts`.

## Stack

| Layer | Choix |
|-------|-------|
| Runtime | Node.js 24 (voir `.nvmrc`) |
| Framework | Next.js 16 (App Router) + React 19 |
| Data-fetching | TanStack Query (`lib/api/*.ts`, client dans `lib/api/query-client.ts`) |
| Package manager | npm (un seul lockfile) |
| Style | Tailwind CSS 3 + Radix et Base UI |
| Animations | Framer Motion |
| Tests | Vitest (`tests/`) |
| PWA | Service worker + manifest (`components/shared/PWARegister.tsx`) |

## Organisation du code

Une page de `app/` reste courte : elle lit les donnees et assemble des composants.
Les morceaux d'un ecran vivent dans `components/<espace>/<ecran>/`, un fichier par
composant ou par famille de petits composants, la logique sans JSX dans un `.ts` :

| Ecran | Dossier |
|-------|---------|
| Fiche recette (batch cooker) | `components/chef/recipes/DishForm.tsx` + `dish-form/` |
| Menus et recettes (batch cooker) | `components/chef/recipes/catalogue/` |
| Palier et abonnement (batch cooker) | `components/chef/palier/` ; données et paiements dans `lib/api/chef-subscription.ts`, rien n'est calculé à l'écran |
| Relevés mensuels et factures d'abonnement (batch cooker) | `components/chef/paiements/RelevesEtFactures.tsx` ; `lib/api/chef-statements.ts` |
| Prestations (batch cooker) | `components/chef/prestation/` |
| Menus de la semaine (public et client) | `components/menu/` ; `ChefMenuBrowser.tsx` ne fait que reexporter |
| « Nos villes » (`/nos-villes`) et « Plan du site » (`/plan-du-site`, villes et thèmes du blog seulement) | `components/villes/` ; règles et dessins : `lib/villes.ts`, `public/villes/` ; thèmes : `lib/guides.server.ts` |
| Reservation (client) | `components/client/reservation/` |
| Sessions régulières (client, `/espace-client/commandes/confirmer/[id]`) | `components/client/series/` ; `lib/api/series.ts` ; étape « rythme » de la réservation : `components/client/reservation/EtapeRythme.tsx`, `rythme-resa.ts`. Côté batch cooker : `components/chef/prestation/SessionReguliere.tsx` |
| « Mes sessions » : 60 jours affichés, la recherche montre tout | `lib/sessions/recentes.ts` |
| Code promo et carte cadeau à la réservation | `components/client/reservation/CodeEtCarte.tsx`, `codes-resa.ts`, `PrixRecap.tsx` ; tout vient de `POST /me/checkout/price` (`lib/api/codes.ts`) |
| Liste de courses sans ce que le client a déjà | `lib/courses/partage.ts`, `components/shared/DejaLa.tsx` ; page de réservation : `components/client/commande/ListeCourses.tsx` |
| Codes et cartes cadeaux (compte client), code du batch cooker | `components/client/codes/`, `components/chef/CodeParrainage.tsx` |
| Achat d'une carte cadeau (public, `/carte-cadeau`) | `components/carte-cadeau/` |
| Parrainage, codes promo, vente de cartes : montrés seulement si la console les allume | `useCodesEnLigne` (`lib/api/codes.ts`), `lireCodesEnLigne` (`lib/codes.server.ts`), titres dans `lib/codes.ts` |
| Menu de la semaine et son assistant (client) | `components/client/ma-semaine/` + `assistant/` |
| Mon frigo, statistiques, « Ce qu'Artemis retient » (client) | `components/client/frigo/`, `statistiques/`, `profil/` |
| Accueil « Aujourd'hui » (batch cooker) | `components/chef/accueil/` |
| Offres sur-mesure (batch cooker) | `components/chef/offres/` |
| Reponse preparee (messagerie) | `components/messaging/ReponsePreparee.tsx` |
| « Ajouter à mon agenda » (client) : le calendrier de l'appareil, jamais un fichier | `lib/client/agenda.ts`, `useOuvrirAgenda`, `app/api/agenda/` (iPhone) |
| Site installable (invitation, nouvelle version) | `components/shared/installation/` + `lib/installation/` ; service worker `public/sw.js`, ecran hors connexion `public/hors-connexion/` |
| Notifications du telephone (par appareil, puis par sujet) | `components/shared/notifications/` + `lib/notifications/telephone.ts` ; reception dans `public/sw.js`, envoi par l'API (`/me/push`) |

Cote batch cooker, un prix s'affiche toujours en TTC paye par le client ; le net encaisse
vient dans le detail (HT, TVA, part Lab's Food). Un seul calcul : `apercuDuPrix`
(`lib/chef/argent.ts`), jamais une soustraction dans un composant.

Cote client, le prix d'une session depend du moyen de paiement : la moitie seulement avec
l'avance immediate, le total sinon, avec le credit d'impot annonce a part. Un seul calcul :
`aPayer` (`lib/client/a-payer.ts`).

Viser moins de 500 lignes par fichier. Sous Windows, deux fichiers d'un meme dossier
ne doivent pas differer que par la casse (`etapes.ts` et `Etapes.tsx`).

## Regles a ne pas casser

- **Toute date s'affiche et se saisit a l'heure de Paris**, ou que soit le visiteur :
  `timeZone: 'Europe/Paris'` sur chaque `toLocale…String` d'un instant, `aParis()` avant
  de lire un jour ou une heure, `depuisParis()` avant d'envoyer un creneau (`lib/time.ts`).
  Les tests tournent avec l'horloge de New York pour le verifier.
- **Une liste de l'API est paginee (20 par defaut)** : un total, une prochaine session ou
  une recherche passe par `useAllMyBookings` / `useAllChefBookings`, jamais par une page.
- **On vouvoie** partout, messages d'erreur compris.
- **Photos** : allegees dans le navigateur avant l'envoi (`lib/api/optimize-photo.ts`),
  chargees a l'approche de l'ecran (`loading="lazy"`). `public/` est servi tel quel : n'y
  mettre que ce qui s'affiche.

## Suivi (erreurs, usage, KPI)

Sentry pour les erreurs, PostHog pour l'usage : qui fait quoi, événements suivis, KPI et routine dans [`LF-BackEnd/docs/suivi-technique.md`](../LF-BackEnd/docs/suivi-technique.md).

## Guidelines UI/UX

Toute modification d'ecran suit [`docs/ui-ux-guidelines.md`](docs/ui-ux-guidelines.md) :
budget de mouvement par frequence d'usage, lois d'UX, interdits anti-slop,
contraste et rayons, etats de chargement (squelettes), tokens et checklist de
revue. La charte de marque reste sur `/brand`. La console (`admin-dashboard`) a
sa propre palette et son propre document : ne pas melanger les valeurs.

## Demarrage local

```bash
npm install
cp .env.example .env.local   # voir la section Variables d'environnement
npm run dev
```

Ouvre http://localhost:3005 (port fixe, voir `package.json`).

## Variables d'environnement

Toutes commentees dans `.env.example`. Au minimum `NEXT_PUBLIC_API_URL` (URL complete de
l'API, une URL relative arrete le build) et les cles Clerk. Les `NEXT_PUBLIC_*` sont
figees au build.

## Qualite / hooks

```bash
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm test           # vitest : prix, dates, codes (sans navigateur ni API)
npm run build      # next build
```

Hook pre-commit (Husky + lint-staged) : `eslint --fix` sur les fichiers stages,
installe automatiquement via `npm install` (`scripts.prepare`).

## Deploiement

Railway (projet `LF-Frontend`), pas Vercel. `develop` est servi sur
`batchcooking-dev.labsfood.fr`, `main` en production. C'est la qu'on verifie un
changement d'ecran une fois fusionne dans `develop`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
