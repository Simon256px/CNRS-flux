import type { ArticlePage, SourceKind } from "../lib/types.ts";
import { ACTIVE_SOURCES, ORGANIZATIONS } from "../collector/sources.ts";
import { facets } from "../lib/feed.ts";
import {
  formatDate,
  formatTime,
  pad,
  SLASHES,
  type SourceRef,
} from "../lib/display.ts";
import { OrgStrip } from "./Chrome.tsx";
import { ArticleCard } from "./ArticleCard.tsx";
import type { Lang } from "./render.tsx";

const PAGE_SIZE = 24;

const KIND_TABS: Record<Lang, { value: "" | SourceKind; label: string }[]> = {
  fr: [
    { value: "", label: "Tout" },
    { value: "institut", label: "Instituts" },
    { value: "delegation", label: "Délégations" },
    { value: "journal", label: "Journal" },
    { value: "national", label: "National" },
  ],
  en: [
    { value: "", label: "All" },
    { value: "institut", label: "Institutes" },
    { value: "delegation", label: "Delegations" },
    { value: "journal", label: "Journal" },
    { value: "national", label: "National" },
  ],
};

export interface HomePageProps {
  initial: ArticlePage;
  lastFetchAt: number;
  errors: number;
  lang: Lang;
}

export function HomePage({ initial, lastFetchAt, errors, lang }: HomePageProps) {
  const isEn = lang === "en";
  const { regions, themes } = facets();
  const sources: SourceRef[] = ACTIVE_SOURCES.map((s) => ({
    id: s.id,
    shortName: s.shortName,
    name: s.name,
    kind: s.kind,
    region: s.region,
  }));
  const sourceById = new Map(sources.map((s) => [s.id, s]));
  const enabledOrgs = ORGANIZATIONS.filter((o) => o.enabled);
  const lastSync = lastFetchAt
    ? formatDate(lastFetchAt) + " " + formatTime(lastFetchAt)
    : "—";

  const bootstrapJson = JSON.stringify({
    total: initial.total,
    loaded: initial.articles.length,
    pageSize: PAGE_SIZE,
    sources,
    lang,
  }).replace(/</g, "\\u003c");

  const nextBatch = Math.min(PAGE_SIZE, initial.total - initial.articles.length);
  const moreLabel = isEn
    ? "▾ load " + nextBatch + " more — " + pad(initial.articles.length) + "/" + pad(initial.total)
    : "▾ charger " + nextBatch + " de plus — " + pad(initial.articles.length) + "/" + pad(initial.total);

  return (
    <>
      <section class="hero">
        <div class="hero-top fade d-15">
          <span>{isEn ? "( 01 ) — NEWS" : "( 01 ) — ACTUALITÉS"}</span>
          <span>
            {isEn
              ? "SCIENTIFIC NEWS AGGREGATOR · 2026"
              : "AGRÉGATEUR D'ACTUALITÉ SCIENTIFIQUE · 2026"}
          </span>
        </div>
        <div class="hero-middle">
          <h1 class="sr-only">
            CNRS {SLASHES} FLUX —{" "}
            {isEn
              ? "scientific news aggregator"
              : "agrégateur d'actualité scientifique"}
          </h1>
          <div class="title-wrap" aria-hidden="true">
            <canvas id="title-canvas" />
          </div>
          <div class="hint fade d-100">
            {isEn ? "BLOW ON THE PARTICLES" : "SOUFFLEZ SUR LES PARTICULES"}
          </div>
        </div>
        <div class="hero-bottom">
          <div class="avail fade d-45">
            <div class="avail-label">
              <span class="pulse-dot" />
              {isEn
                ? `CONTINUOUS COLLECTION — ${enabledOrgs.length} ORGANIZATIONS`
                : `COLLECTE EN CONTINU — ${enabledOrgs.length} ORGANISMES`}
            </div>
            <p>
              {isEn
                ? "French and European research news — CNRS, Inserm, Inria, CEA, CERN — continuously aggregated, searchable, and filterable."
                : "L'actualité de la recherche française et européenne — CNRS, Inserm, Inria, CEA, CERN — agrégée en continu, recherchable et filtrable."}
            </p>
          </div>
          <div class="scroll-cue fade d-7">
            <span>{isEn ? "( SCROLL )" : "( DÉFILER )"}</span>
            <span class="fil" />
          </div>
          <div class="hero-latest fade d-55">
            <span class="hero-latest-label">
              {isEn ? "LAST SYNC" : "DERNIÈRE SYNCHRO"}
            </span>
            <a href="/api/stats" class="hero-latest-link">{lastSync} ↗</a>
          </div>
        </div>
      </section>

      <section class="telemetry">
        <div class="wrap">
          <div class="kicker">
            {isEn ? "( 02 ) — COLLECTOR TELEMETRY" : "( 02 ) — TÉLÉMÉTRIE DU COLLECTEUR"}
          </div>
          <div
            class="readout"
            aria-label={isEn ? "Collector telemetry" : "Télémétrie du collecteur"}
          >
            <div class="cell">
              <div class="k">{isEn ? "Indexed articles" : "Articles indexés"}</div>
              <div class="v">{pad(initial.total)}</div>
            </div>
            <div class="cell">
              <div class="k">{isEn ? "Tracked feeds" : "Flux suivis"}</div>
              <div class="v">{pad(ACTIVE_SOURCES.length, 2)}</div>
            </div>
            <div class="cell">
              <div class="k">{isEn ? "Feeds in error" : "Flux en erreur"}</div>
              <div class={errors > 0 ? "v bad" : "v"}>{pad(errors, 2)}</div>
            </div>
            <div class="cell">
              <div class="k">{isEn ? "Last sync" : "Dernière synchro"}</div>
              <div class="v quiet">{lastSync}</div>
            </div>
          </div>
        </div>
      </section>

      <section class="home-explorer">
        <div class="wrap">
          <div class="section-head explorer-head">
            <div>
              <div class="kicker">{isEn ? "( 03 ) — NEWS" : "( 03 ) — ACTUALITÉS"}</div>
              <h2>
                {isEn ? "What research is publishing" : "Ce que publie la recherche"}
              </h2>
            </div>
            <OrgStrip lang={lang} />
          </div>

          <section id="news-explorer">
            <div class="console">
              <div class="searchrow">
                <span class="prompt">▸</span>
                <input
                  id="ex-q"
                  type="search"
                  placeholder={isEn
                    ? "Search articles… (title, summary, topic)"
                    : "Rechercher dans les actualités… (titre, résumé, thème)"}
                  aria-label={isEn ? "Search" : "Rechercher"}
                />
              </div>
              <div class="filterrow">
                <div class="tabs" role="tablist" id="ex-tabs">
                  {KIND_TABS[lang].filter(
                    (tab) =>
                      tab.value === "" ||
                      sources.some((s) => s.kind === tab.value),
                  ).map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      class={"tab " + (tab.value === "" ? "on" : "")}
                      data-kind={tab.value}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <select id="ex-org" aria-label={isEn ? "Filter by organization" : "Filtrer par organisme"}>
                  <option value="">{isEn ? "Organization: all" : "Organisme : tous"}</option>
                  {enabledOrgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>

                <select id="ex-source" aria-label={isEn ? "Filter by source" : "Filtrer par source"}>
                  <option value="">{isEn ? "Source: all" : "Source : toutes"}</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>{s.shortName}</option>
                  ))}
                </select>

                {regions.length > 0 && (
                  <select id="ex-region" aria-label={isEn ? "Filter by region" : "Filtrer par région"}>
                    <option value="">{isEn ? "Region: all" : "Région : toutes"}</option>
                    {regions.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                )}

                <select id="ex-theme" aria-label={isEn ? "Filter by topic" : "Filtrer par thème"}>
                  <option value="">{isEn ? "Topic: all" : "Thème : tous"}</option>
                  {themes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>

                <button type="button" class="reset" id="ex-reset" hidden>
                  {isEn ? "✕ Reset" : "✕ Réinitialiser"}
                </button>
              </div>
            </div>

            <div class="status">
              <span id="ex-status-text">
                ( <span class="n" id="ex-count">{pad(initial.total)}</span>{" "}
                ) — {isEn ? "result" : "résultat"}
                {initial.total > 1 ? "s" : ""}
                <span class="cursor" />
              </span>
              <span id="ex-sort">{isEn ? "sort: date ↓" : "tri : date ↓"}</span>
            </div>

            <div class="empty" id="ex-empty" hidden={initial.articles.length > 0}>
              <b>{isEn ? "∅ no signal" : "∅ aucun signal"}</b>
              <br />
              <br />
              {isEn
                ? "No articles match these criteria."
                : "Aucun article ne correspond à ces critères."}
            </div>

            <div class="grid" id="ex-grid" hidden={initial.articles.length === 0}>
              {initial.articles.map((article, i) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  source={sourceById.get(article.sourceId)}
                  index={i}
                  lang={lang}
                />
              ))}
            </div>

            <button
              type="button"
              class="more"
              id="ex-more"
              hidden={initial.articles.length >= initial.total}
            >
              {moreLabel}
            </button>

            <script
              type="application/json"
              id="explorer-data"
              dangerouslySetInnerHTML={{ __html: bootstrapJson }}
            />
          </section>
        </div>
      </section>
    </>
  );
}
