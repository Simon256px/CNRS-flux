/**
 * Serveur HTTP CNRS//FLUX sous Bun 1.5 + Hono + bun:sqlite + Bun.cron.
 */
import { Hono, type Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import { serveStatic } from "hono/bun";
import { closeDb, getDb, listFeedMeta } from "./lib/db.ts";
import {
  activeFeedMeta,
  countAll,
  countBySource,
  facets,
  queryArticles,
} from "./lib/feed.ts";
import { ACTIVE_SOURCES, ORGANIZATIONS } from "./collector/sources.ts";
import { collectAll } from "./collector/rss.ts";
import { CRON_SCHEDULE, registerCron } from "./collector/cron.ts";
import type { SourceKind } from "./lib/types.ts";
import { renderHomePage, renderSourcesPage, type Lang } from "./ui/render.tsx";

const app = new Hono();

function resolveLang(c: Context, forced?: Lang): Lang {
  if (forced) {
    setCookie(c, "lang", forced, { path: "/", maxAge: 31536000, sameSite: "Lax" });
    return forced;
  }
  const q = c.req.query("lang");
  if (q === "en" || q === "fr") {
    setCookie(c, "lang", q, { path: "/", maxAge: 31536000, sameSite: "Lax" });
    return q;
  }
  const ck = getCookie(c, "lang");
  return ck === "en" ? "en" : "fr";
}

app.use("/fonts/*", async (c, next) => {
  await next();
  c.header("Cache-Control", "public, max-age=31536000, immutable");
});
app.use("*", serveStatic({ root: "./static" }));

function handleHome(c: Context, forcedLang?: Lang) {
  const lang = resolveLang(c, forcedLang);
  const initial = queryArticles({ limit: 24 });
  const metas = activeFeedMeta();
  const lastFetchAt = Math.max(0, ...metas.map((m) => m.lastFetchAt));
  const errors = metas.filter((m) => m.lastStatus === "error").length;
  return c.html(renderHomePage({ initial, lastFetchAt, errors, lang }));
}

function handleSources(c: Context, forcedLang?: Lang) {
  const lang = resolveLang(c, forcedLang);
  const metaList = listFeedMeta();
  const counts = countBySource();
  const metas = new Map(metaList.map((m) => [m.sourceId, m]));
  return c.html(renderSourcesPage({ metas, counts, lang }));
}

app.get("/", (c) => handleHome(c));
app.get("/en", (c) => handleHome(c, "en"));
app.get("/en/", (c) => handleHome(c, "en"));
app.get("/sources", (c) => handleSources(c));
app.get("/en/sources", (c) => handleSources(c, "en"));

const api = new Hono().basePath("/api");

api.get("/articles", (c) => {
  const q = c.req.query();
  const page = queryArticles({
    q: q.q,
    org: q.org || undefined,
    kind: (q.kind || undefined) as SourceKind | undefined,
    source: q.source || undefined,
    region: q.region || undefined,
    theme: q.theme || undefined,
    limit: q.limit ? Number(q.limit) : undefined,
    offset: q.offset ? Number(q.offset) : undefined,
  });
  return c.json(page);
});

api.get("/sources", (c) => {
  const metaList = listFeedMeta();
  const counts = countBySource();
  const metas = new Map(metaList.map((m) => [m.sourceId, m]));
  return c.json({
    organizations: ORGANIZATIONS,
    sources: ACTIVE_SOURCES.map((s) => ({
      ...s,
      count: counts.get(s.id) ?? 0,
      meta: metas.get(s.id) ?? null,
    })),
    facets: facets(),
  });
});

api.get("/stats", (c) => {
  const metas = activeFeedMeta();
  const articles = countAll();
  const lastFetchAt = Math.max(0, ...metas.map((m) => m.lastFetchAt));
  return c.json({
    articles,
    sources: ACTIVE_SOURCES.length,
    organizations: ORGANIZATIONS.filter((o) => o.enabled).length,
    errors: metas.filter((m) => m.lastStatus === "error").length,
    lastFetchAt: lastFetchAt || null,
    cron: CRON_SCHEDULE,
  });
});

api.post("/collect", async (c) => {
  const token = process.env.COLLECT_TOKEN;
  if (!token) {
    return c.json({ error: "COLLECT_TOKEN non configuré : endpoint désactivé" }, 503);
  }
  if (c.req.header("authorization") !== "Bearer " + token) {
    return c.json({ error: "Jeton invalide ou absent" }, 401);
  }
  const results = await collectAll();
  return c.json({
    added: results.reduce((sum, r) => sum + r.added, 0),
    results,
  });
});

api.notFound((c) => c.json({ error: "Route API inconnue" }, 404));
app.route("/", api);

const HOST = process.env.HOST || "127.0.0.1";
const PORT = Number(process.env.PORT || 8010);

getDb();

const cronJob = process.env.DISABLE_CRON === "1" ? null : registerCron();

const server = Bun.serve({
  hostname: HOST,
  port: PORT,
  fetch: app.fetch,
});

console.log("[server] CNRS//FLUX (Bun " + Bun.version + ") prêt sur http://" + HOST + ":" + PORT);

function shutdown(signal: string) {
  console.log("[server] signal " + signal + " reçu, arrêt propre…");
  try { cronJob?.stop(); } catch { /* ignore */ }
  try { server.stop(true); } catch { /* ignore */ }
  closeDb();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
