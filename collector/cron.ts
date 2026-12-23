/**
 * Planification de la collecte via Bun.cron.
 *
 * - registerCron() : appelé au démarrage du serveur (server.ts). Enregistre
 *   la tâche Bun.cron (toutes les 30 min) et lance une collecte initiale
 *   si la dernière remonte à plus de 30 min (ou n'a jamais eu lieu).
 * - bun run collect : exécute ce module directement pour une collecte unique.
 */
import { closeDb, listFeedMeta } from "../lib/db.ts";
import { collectAll } from "./rss.ts";

export const CRON_SCHEDULE = "*/30 * * * *";
const STALE_AFTER_MS = 30 * 60 * 1000;

export function registerCron() {
  let running = false;
  const runCollect = async () => {
    if (running) return;
    running = true;
    try {
      await collectAll();
    } catch (error) {
      console.error("[collect] erreur cron :", error);
    } finally {
      running = false;
    }
  };

  const job = Bun.cron(CRON_SCHEDULE, () => {
    void runCollect();
  });

  queueMicrotask(async () => {
    try {
      const metas = listFeedMeta();
      const lastFetch = Math.max(0, ...metas.map((m) => m.lastFetchAt));
      if (Date.now() - lastFetch > STALE_AFTER_MS) {
        console.log(
          "[collect] données absentes ou périmées → collecte initiale",
        );
        await runCollect();
      }
    } catch (error) {
      console.error("[collect] collecte initiale impossible :", error);
    }
  });

  return job;
}

if (import.meta.main) {
  await collectAll();
  closeDb();
  process.exit(0);
}
