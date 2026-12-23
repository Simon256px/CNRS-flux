/**
 * Couche de persistance SQLite via bun:sqlite (mode WAL).
 *
 * Remplace Deno KV avec une compatibilité totale sur les modèles Article et
 * FeedMeta, des index natifs sur published_at / source_id / org, et une
 * déduplication atomique sur la clé primaire id.
 */
import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Article, FeedMeta } from "./types.ts";

let dbInstance: Database | undefined;

function resolveDbPath(): string {
  return process.env.DB_PATH || "./data/flux.sqlite";
}

export function getDb(): Database {
  if (dbInstance) return dbInstance;
  const dbPath = resolveDbPath();
  if (dbPath !== ":memory:") {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new Database(dbPath, { create: true });
  db.exec([
    "PRAGMA journal_mode = WAL;",
    "PRAGMA synchronous = NORMAL;",
    "PRAGMA busy_timeout = 5000;",
    "PRAGMA temp_store = MEMORY;",
    "CREATE TABLE IF NOT EXISTS articles (",
    "  id TEXT PRIMARY KEY,",
    "  source_id TEXT NOT NULL,",
    "  org TEXT NOT NULL,",
    "  title TEXT NOT NULL,",
    "  link TEXT NOT NULL,",
    "  summary TEXT NOT NULL DEFAULT '',",
    "  image TEXT,",
    "  categories TEXT NOT NULL DEFAULT '[]',",
    "  themes TEXT NOT NULL DEFAULT '[]',",
    "  published_at INTEGER NOT NULL,",
    "  fetched_at INTEGER NOT NULL",
    ");",
    "CREATE INDEX IF NOT EXISTS idx_articles_published ON articles (published_at DESC, id ASC);",
    "CREATE INDEX IF NOT EXISTS idx_articles_source ON articles (source_id, published_at DESC);",
    "CREATE INDEX IF NOT EXISTS idx_articles_org ON articles (org, published_at DESC);",
    "CREATE TABLE IF NOT EXISTS feed_meta (",
    "  source_id TEXT PRIMARY KEY,",
    "  etag TEXT,",
    "  last_modified TEXT,",
    "  last_fetch_at INTEGER NOT NULL,",
    "  last_status TEXT NOT NULL,",
    "  last_error TEXT,",
    "  last_added INTEGER NOT NULL DEFAULT 0,",
    "  total INTEGER NOT NULL DEFAULT 0",
    ");",
  ].join("\n"));
  dbInstance = db;
  return db;
}

export function closeDb(): void {
  if (!dbInstance) return;
  try {
    dbInstance.close(false);
  } catch {
    // ignore close errors on shutdown
  }
  dbInstance = undefined;
}

interface ArticleRow {
  id: string;
  source_id: string;
  org: string;
  title: string;
  link: string;
  summary: string;
  image: string | null;
  categories: string;
  themes: string;
  published_at: number;
  fetched_at: number;
}

interface FeedMetaRow {
  source_id: string;
  etag: string | null;
  last_modified: string | null;
  last_fetch_at: number;
  last_status: FeedMeta["lastStatus"];
  last_error: string | null;
  last_added: number;
  total: number;
}

function rowToArticle(r: ArticleRow): Article {
  const article: Article = {
    id: r.id,
    sourceId: r.source_id,
    org: r.org,
    title: r.title,
    link: r.link,
    summary: r.summary,
    categories: JSON.parse(r.categories) as string[],
    themes: JSON.parse(r.themes) as string[],
    publishedAt: r.published_at,
    fetchedAt: r.fetched_at,
  };
  if (r.image) article.image = r.image;
  return article;
}

function rowToFeedMeta(r: FeedMetaRow): FeedMeta {
  const meta: FeedMeta = {
    sourceId: r.source_id,
    lastFetchAt: r.last_fetch_at,
    lastStatus: r.last_status,
    lastAdded: r.last_added,
    total: r.total,
  };
  if (r.etag) meta.etag = r.etag;
  if (r.last_modified) meta.lastModified = r.last_modified;
  if (r.last_error) meta.lastError = r.last_error;
  return meta;
}

export function saveArticle(article: Article): boolean {
  const db = getDb();
  const stmt = db.query(
    "INSERT OR IGNORE INTO articles (id, source_id, org, title, link, summary, image, categories, themes, published_at, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const res = stmt.run(
    article.id,
    article.sourceId,
    article.org,
    article.title,
    article.link,
    article.summary,
    article.image ?? null,
    JSON.stringify(article.categories ?? []),
    JSON.stringify(article.themes ?? []),
    article.publishedAt,
    article.fetchedAt,
  );
  return res.changes > 0;
}

export function listArticles(): Article[] {
  const db = getDb();
  const rows = db.query<ArticleRow, []>(
    "SELECT id, source_id, org, title, link, summary, image, categories, themes, published_at, fetched_at FROM articles ORDER BY published_at DESC, id ASC",
  ).all();
  return rows.map(rowToArticle);
}

export function knownArticleIds(ids: string[]): Set<string> {
  const known = new Set<string>();
  if (ids.length === 0) return known;
  const db = getDb();
  for (let i = 0; i < ids.length; i += 200) {
    const batch = ids.slice(i, i + 200);
    const placeholders = batch.map(() => "?").join(",");
    const rows = db.query<{ id: string }, string[]>(
      "SELECT id FROM articles WHERE id IN (" + placeholders + ")",
    ).all(...batch);
    for (const r of rows) known.add(r.id);
  }
  return known;
}

export function getArticle(id: string): Article | null {
  const db = getDb();
  const row = db.query<ArticleRow, [string]>(
    "SELECT id, source_id, org, title, link, summary, image, categories, themes, published_at, fetched_at FROM articles WHERE id = ?",
  ).get(id);
  return row ? rowToArticle(row) : null;
}

export function setFeedMeta(meta: FeedMeta): void {
  const db = getDb();
  db.query(
    "INSERT INTO feed_meta (source_id, etag, last_modified, last_fetch_at, last_status, last_error, last_added, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(source_id) DO UPDATE SET etag = excluded.etag, last_modified = excluded.last_modified, last_fetch_at = excluded.last_fetch_at, last_status = excluded.last_status, last_error = excluded.last_error, last_added = excluded.last_added, total = excluded.total",
  ).run(
    meta.sourceId,
    meta.etag ?? null,
    meta.lastModified ?? null,
    meta.lastFetchAt,
    meta.lastStatus,
    meta.lastError ?? null,
    meta.lastAdded,
    meta.total,
  );
}

export function getFeedMeta(sourceId: string): FeedMeta | null {
  const db = getDb();
  const row = db.query<FeedMetaRow, [string]>(
    "SELECT source_id, etag, last_modified, last_fetch_at, last_status, last_error, last_added, total FROM feed_meta WHERE source_id = ?",
  ).get(sourceId);
  return row ? rowToFeedMeta(row) : null;
}

export function listFeedMeta(): FeedMeta[] {
  const db = getDb();
  const rows = db.query<FeedMetaRow, []>(
    "SELECT source_id, etag, last_modified, last_fetch_at, last_status, last_error, last_added, total FROM feed_meta",
  ).all();
  return rows.map(rowToFeedMeta);
}

export function countArticles(): number {
  const db = getDb();
  const row = db.query<{ n: number }, []>(
    "SELECT COUNT(*) AS n FROM articles",
  ).get();
  return row?.n ?? 0;
}

export function countBySourceDb(): Map<string, number> {
  const db = getDb();
  const rows = db.query<{ source_id: string; n: number }, []>(
    "SELECT source_id, COUNT(*) AS n FROM articles GROUP BY source_id",
  ).all();
  return new Map(rows.map((r) => [r.source_id, r.n]));
}
