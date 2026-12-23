# CNRS//FLUX

> L'actualité scientifique française au même endroit, collectée toute seule.

CNRS//FLUX agrège les actualités d'une vingtaine d'organismes de recherche et de
médias scientifiques — CNRS Le Journal, Inserm, CEA, CERN, ESA, IRD, IPGP,
Gustave Roussy, Météo-France, Observatoire de Paris, Université Paris-Saclay,
The Conversation, Reporterre, Vert, Bon Pote, Splann!, AFIS, Sciences Humaines…
Les articles sont collectés automatiquement, stockés dans SQLite, et se
cherchent et se filtrent par organisme, région ou thème.

En ligne sur **[flux.simoncourtois.com](https://flux.simoncourtois.com/)**.

Construit sur [Bun](https://bun.sh) 1.5 : [Hono](https://hono.dev) (routes,
API et rendu serveur avec `hono/jsx`), `bun:sqlite` en mode WAL (stockage),
`Bun.cron` (collecte planifiée) et [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser)
(lecture des flux RSS et Atom). Deux dépendances, pas de bundler.

## Sommaire

- [Démarrage](#démarrage)
- [Fonctionnement](#fonctionnement)
- [API](#api)
- [Sources](#sources)
- [Ajouter une source](#ajouter-une-source)
- [Structure](#structure)
- [Déploiement](#déploiement)
- [Contribuer](#contribuer)
- [Soutenir le projet](#soutenir-le-projet)
- [Licence](#licence)

## Démarrage

Prérequis : [Bun](https://bun.sh) 1.5 ou plus (`bun --version`).

```sh
git clone https://github.com/Simon256px/CNRS-flux.git
cd CNRS-flux
bun install
bun run dev              # http://localhost:8010, collecte initiale au démarrage
```

| Commande          | Rôle                                                              |
| ----------------- | ----------------------------------------------------------------- |
| `bun install`     | installe les dépendances (`hono`, `fast-xml-parser`)              |
| `bun run dev`     | serveur de développement avec rechargement (`bun --watch`)        |
| `bun run server.ts` | lance le serveur (équivalent de `bun run start`)                |
| `bun run collect` | lance une collecte unique, puis s'arrête                          |

Aucune configuration n'est nécessaire : la base SQLite est créée au premier
lancement, dans `./data/flux.sqlite`.

| Variable        | Rôle                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `DB_PATH`       | emplacement de la base SQLite (`./data/flux.sqlite` par défaut)           |
| `HOST`          | adresse d'écoute (`127.0.0.1` par défaut)                                 |
| `PORT`          | port d'écoute (`8010` par défaut)                                         |
| `COLLECT_TOKEN` | active `POST /api/collect` ; sans lui, l'endpoint reste fermé             |
| `DISABLE_CRON`  | à `1`, désactive la collecte planifiée (utile pour travailler sur l'interface) |

## Fonctionnement

1. `Bun.cron` déclenche la collecte toutes les 30 minutes (`*/30 * * * *`),
   ainsi qu'au démarrage si les données ont plus de 30 minutes. Les flux sont
   téléchargés avec une concurrence bornée et un GET conditionnel (`ETag` /
   `Last-Modified`).
2. Chaque article est parsé (RSS 2.0 ou Atom, avec `fast-xml-parser`), nettoyé du
   HTML, rattaché à ses thèmes, et enrichi d'une image Open Graph si le flux n'en
   fournit pas.
3. L'insertion est dédupliquée : la clé primaire est un hash SHA-256 du `guid` ou
   du lien, et un article déjà connu est ignoré (`INSERT OR IGNORE`).
4. Les index SQLite sur la date de publication, la source et l'organisme donnent
   un parcours antéchronologique ; l'API filtre et pagine par-dessus.
5. Les pages sont rendues côté serveur avec `hono/jsx` ; un peu de JavaScript
   natif (`static/js/`) gère l'explorateur, la recherche et les animations.

## API

| Endpoint            | Description                                                        |
| ------------------- | ------------------------------------------------------------------ |
| `GET /api/articles` | `q`, `org`, `kind`, `source`, `region`, `theme`, `limit`, `offset` |
| `GET /api/sources`  | organismes, sources actives, état de collecte, facettes            |
| `GET /api/stats`    | compteurs globaux, dernière synchronisation, planification         |
| `POST /api/collect` | collecte manuelle, avec `Authorization: Bearer $COLLECT_TOKEN`     |

## Sources

**CNRS** : CNRS Le Journal, avec ses rubriques rattachées aux thèmes.

**Organismes de recherche** : Inserm (actualités et salle de presse), CEA, CERN,
ESA (actualités et Webb), IRD, IPGP, Gustave Roussy, Météo-France, Observatoire
de Paris, Université Paris-Saclay.

**Médias** : Futura Sciences (contenu sponsorisé filtré), The Conversation
France, et des médias indépendants dont la structure a été vérifiée sur leurs
mentions légales : Reporterre, Vert, Bon Pote, Splann!, AFIS, Sciences Humaines.

**Déclarées mais désactivées**, faute de flux RSS exploitable : CNES, Institut
Pasteur, INRAE, IFREMER, BRGM, ANSES, Institut Curie, Inria, Sorbonne
Université, ainsi que les instituts et délégations régionales du CNRS, dont les
anciens flux sont figés.

## Ajouter une source

Tout passe par le registre [`collector/sources.ts`](collector/sources.ts) ;
collecteur, API et interface prennent une nouvelle entrée en compte d'eux-mêmes.

- **Flux CNRS ou laboratoire** : une entrée
  `cnrs({ id, kind, name, shortName, host, region?, themes? })`, avec
  `kind: "laboratoire"` pour un labo.
- **Nouvel organisme** : passer son entrée `ORGANIZATIONS` à `enabled: true`,
  puis déclarer ses sources avec `org: "<id>"`. Le filtre par organisme apparaît
  tout seul.
- **Nouveaux thèmes** : compléter `THEMES` et `THEME_ALIASES`, qui associent les
  catégories brutes des flux aux thèmes du site.

## Structure

```
server.ts          serveur Hono : pages, API `/api`, fichiers statiques, `Bun.cron`
collector/
  sources.ts       registre des organismes, flux, régions et thèmes
  parser.ts        parsing RSS 2.0 / Atom
  rss.ts           téléchargement conditionnel, normalisation, og:image, déduplication
  cron.ts          planification `Bun.cron` et collecte initiale
lib/
  db.ts            couche `bun:sqlite` (WAL, index, déduplication)
  feed.ts          lecture filtrée et paginée, facettes, cache
  search.ts        recherche plein texte, accents ignorés
ui/                pages et composants `hono/jsx` (accueil, sources, carte article)
static/            CSS, JavaScript natif, polices auto-hébergées
scripts/           migration ponctuelle de l'ancienne base vers SQLite (déjà exécutée)
.github/workflows/ déploiement automatique (`deploy.yml`)
```

## Design

Interface sombre façon « terminal scientifique » : vert phosphore sur fond quasi
noir, IBM Plex Mono pour la donnée, Space Grotesk pour les titres, tuiles
typographiques pour les articles sans visuel. Polices auto-hébergées, aucune
dépendance front externe.

## Déploiement

Le site tourne sur un serveur Fedora comme service systemd (`cnrs-flux`), derrière
nginx. À chaque push sur `main`, le workflow GitHub Actions
[`deploy.yml`](.github/workflows/deploy.yml) se connecte en SSH au serveur et
lance son script de déploiement : `git pull --ff-only`, `bun install
--frozen-lockfile`, puis redémarrage du service. La base SQLite vit hors du
dépôt et persiste d'un déploiement à l'autre.

Le workflow peut aussi être relancé à la main depuis l'onglet Actions
(`workflow_dispatch`). Ses accès SSH sont des secrets du dépôt (`VPS_SSH_KEY`,
`VPS_HOST`, `VPS_USER`).

## Contribuer

Une source à proposer, un flux cassé, un bug ? Tout est expliqué dans
[CONTRIBUTING.md](CONTRIBUTING.md).

## Soutenir le projet

CNRS//FLUX est gratuit, sans publicité ni pistage. S'il vous est utile, vous
pouvez me soutenir sur [ko-fi.com/simon256px](https://ko-fi.com/simon256px).

## Licence

Code distribué sous [licence MIT](LICENSE). Les articles agrégés restent la
propriété de leurs éditeurs : le site n'en affiche que le titre, le résumé
publié dans le flux, l'image d'aperçu et un lien vers l'original.

