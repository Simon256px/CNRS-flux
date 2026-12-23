# CLAUDE.md — CNRS//FLUX

Agrégateur d'actualité scientifique (CNRS, Inserm, Inria, CEA, CERN, revues spécialisées), stack **Bun 1.5** : Hono, `bun:sqlite` (WAL), `Bun.cron()`, rendu JSX/SSR natif, déploiement automatique via GitHub Actions sur le VPS. En ligne : https://flux.simoncourtois.com.

## Commandes

```sh
bun run dev      # serveur de dev avec --watch (http://localhost:8010)
bun run start    # serveur de production (server.ts)
bun run collect  # collecte manuelle unique des flux RSS/Atom
```

## Architecture (règles du projet)

- `collector/sources.ts` est le **registre unique** : tout organisme/flux s'ajoute là ; le collecteur, l'API et l'UI suivent automatiquement.
- Stockage : `bun:sqlite` en mode WAL (`lib/db.ts`), fichier `data/flux.sqlite` (ou `FLUX_DB_PATH`).
- Les compteurs affichés viennent directement de SQLite (`lib/feed.ts` `countAll` / `countBySource`), jamais de compteurs incrémentaux non fiables.
- Insertion d'articles : déduplication atomique par hash SHA-256 du guid/lien (`lib/db.ts`).
- La collecte périodique tourne via `Bun.cron()` dans `server.ts` ; le démarrage ne doit jamais échouer à cause du réseau (collecte initiale protégée par `try/catch`).
- UI : design v2 sombre (`#0A0A0C`), accent `#D84122`, JetBrains Mono, titre particulaire `CNRS // FLUX` et fond champ scientifique + collisionneur synchrotron (`static/styles.css`, `static/js/`).
- Déploiement : push sur `main` -> `.github/workflows/deploy.yml` -> rsync + `bun install --production` + restart `cnrs-flux.service`.
