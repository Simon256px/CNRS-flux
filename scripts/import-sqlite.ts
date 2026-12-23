/**
 * Script idempotent Bun : importe un export NDJSON de Deno KV dans flux.sqlite.
 * Usage : DB_PATH=/srv/cnrs-flux/data/flux.sqlite bun run scripts/import-sqlite.ts <export.ndjson>
 */
import { readFileSync } from "node:fs";
import { closeDb, countArticles, getDb, listFeedMeta } from "../lib/db.ts";
import type { Article, FeedMeta } from "../lib/types.ts";

const inPath = process.argv[2];
if (!inPath) {
  console.error("Usage: bun run scripts/import-sqlite.ts <export.ndjson>");
  process.exit(1);
}

const db = getDb();
const raw = readFileSync(inPath, "utf8");
const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);

const insertArticle = db.query(
  "INSERT OR IGNORE INTO articles (id, source_id, org, title, link, summary, image, categories, themes, published_at, fetched_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
);

const upsertMeta = db.query(
  "INSERT INTO feed_meta (source_id, etag, last_modified, last_fetch_at, last_status, last_error, last_added, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(source_id) DO UPDATE SET etag = excluded.etag, last_modified = excluded.last_modified, last_fetch_at = excluded.last_fetch_at, last_status = excluded.last_status, last_error = excluded.last_error, last_added = excluded.last_added, total = excluded.total",
);

let seenArticles = 0;
let insertedArticles = 0;
let importedMeta = 0;

const tx = db.transaction(() => {
  for (const line of lines) {
    const rec = JSON.parse(line) as
      | { kind: "article"; value: Article }
      | { kind: "feed_meta"; value: FeedMeta };

    if (rec.kind === "article") {
      seenArticles++;
      const a = rec.value;
      const res = insertArticle.run(
        a.id,
        a.sourceId,
        a.org,
        a.title,
        a.link,
        a.summary ?? "",
        a.image ?? null,
        JSON.stringify(a.categories ?? []),
        JSON.stringify(a.themes ?? []),
        a.publishedAt,
        a.fetchedAt ?? a.publishedAt,
      );
      if (res.changes > 0) insertedArticles++;
    } else if (rec.kind === "feed_meta") {
      importedMeta++;
      const m = rec.value;
      upsertMeta.run(
        m.sourceId,
        m.etag ?? null,
        m.lastModified ?? null,
        m.lastFetchAt,
        m.lastStatus,
        m.lastError ?? null,
        m.lastAdded ?? 0,
        m.total ?? 0,
      );
    }
  }
});

tx();

const totalArticles = countArticles();
const totalMeta = listFeedMeta().length;
const range = db.query<{ min_ts: number | null; max_ts: number | null }, []>(
  "SELECT MIN(published_at) AS min_ts, MAX(published_at) AS max_ts FROM articles",
).get();

closeDb();

console.log(JSON.stringify({
  seenArticles,
  insertedArticles,
  totalArticlesInSqlite: totalArticles,
  importedMeta,
  totalMetaInSqlite: totalMeta,
  earliestPublishedAt: range?.min_ts ? new Date(range.min_ts).toISOString() : null,
  latestPublishedAt: range?.max_ts ? new Date(range.max_ts).toISOString() : null,
}, null, 2));
