/**
 * Script one-shot Deno : exporte tout Deno KV (flux.db) en NDJSON.
 * Usage : deno run -A --unstable-kv scripts/export-kv.ts <flux.db> <out.ndjson>
 */
const kvPath = Deno.args[0];
const outPath = Deno.args[1];
if (!kvPath || !outPath) {
  console.error("Usage: deno run -A --unstable-kv scripts/export-kv.ts <flux.db> <out.ndjson>");
  Deno.exit(1);
}

const kv = await Deno.openKv(kvPath);
const out = await Deno.open(outPath, { write: true, create: true, truncate: true });
const enc = new TextEncoder();

let articles = 0;
let feedMeta = 0;
let refs = 0;
let minTs = Infinity;
let maxTs = 0;

for await (const entry of kv.list({ prefix: ["articles_by_date"] })) {
  const val = entry.value as { publishedAt?: number };
  if (typeof val?.publishedAt === "number") {
    if (val.publishedAt < minTs) minTs = val.publishedAt;
    if (val.publishedAt > maxTs) maxTs = val.publishedAt;
  }
  await out.write(enc.encode(JSON.stringify({ kind: "article", value: entry.value }) + "\n"));
  articles++;
}

for await (const entry of kv.list({ prefix: ["feed_meta"] })) {
  await out.write(enc.encode(JSON.stringify({ kind: "feed_meta", value: entry.value }) + "\n"));
  feedMeta++;
}

for await (const _ of kv.list({ prefix: ["article_ref"] })) {
  refs++;
}

out.close();
kv.close();

console.log(JSON.stringify({
  exportedArticles: articles,
  articleRefs: refs,
  exportedFeedMeta: feedMeta,
  earliestPublishedAt: Number.isFinite(minTs) ? new Date(minTs).toISOString() : null,
  latestPublishedAt: maxTs > 0 ? new Date(maxTs).toISOString() : null,
}, null, 2));
