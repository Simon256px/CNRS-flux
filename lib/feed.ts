/**
 * Requêtes métier sur le fil d'actualités : filtrage par facettes,
 * recherche textuelle et pagination. Utilisé à la fois par l'API HTTP
 * (Hono) et par le rendu serveur (SSR).
 */
import { ACTIVE_SOURCES, getSource } from "../collector/sources.ts";
import {
  countArticles,
  countBySourceDb,
  listArticles,
  listFeedMeta,
} from "./db.ts";
import { searchArticles } from "./search.ts";
import type { Article, ArticlePage, ArticleQuery, FeedMeta, Source } from "./types.ts";

const CACHE_TTL_MS = 60_000;
let cache: { articles: Article[]; at: number } | null = null;

/** Invalide le cache après une collecte. */
export function invalidateFeedCache(): void {
  cache = null;
}

function allArticles(): Article[] {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.articles;
  const articles = listArticles();
  cache = { articles, at: now };
  return articles;
}

const ACTIVE_SOURCE_IDS = new Set(ACTIVE_SOURCES.map((s) => s.id));

/** Métadonnées des seules sources actives (ignore les sources retirées). */
export function activeFeedMeta(): FeedMeta[] {
  return listFeedMeta().filter((m) => ACTIVE_SOURCE_IDS.has(m.sourceId));
}

function matchesSource(
  source: Source | undefined,
  query: ArticleQuery,
): boolean {
  if (!source) return false;
  if (query.org && source.org !== query.org) return false;
  if (query.kind && source.kind !== query.kind) return false;
  if (query.source && source.id !== query.source) return false;
  if (query.region && source.region !== query.region) return false;
  return true;
}

/** Applique filtres + recherche + pagination. */
export function queryArticles(query: ArticleQuery): ArticlePage {
  const limit = Math.min(Math.max(query.limit ?? 24, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  let articles = allArticles();

  if (query.org || query.kind || query.source || query.region) {
    articles = articles.filter((a) =>
      matchesSource(getSource(a.sourceId), query)
    );
  }
  if (query.theme) {
    articles = articles.filter((a) => a.themes.includes(query.theme!));
  }
  if (query.q?.trim()) {
    articles = searchArticles(articles, query.q);
  }

  return {
    articles: articles.slice(offset, offset + limit),
    total: articles.length,
    offset,
    limit,
  };
}

export function countBySource(): Map<string, number> {
  return countBySourceDb();
}

export function countAll(): number {
  return countArticles();
}

/** Valeurs de facettes pour construire les filtres de l'UI. */
export function facets() {
  const regions = [
    ...new Set(
      ACTIVE_SOURCES.map((s) => s.region).filter((r): r is string => !!r),
    ),
  ].sort((a, b) => a.localeCompare(b, "fr"));
  const themes = [
    ...new Set(ACTIVE_SOURCES.flatMap((s) => s.themes)),
  ].sort((a, b) => a.localeCompare(b, "fr"));
  return { regions, themes };
}
