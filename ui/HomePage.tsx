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

const PAGE_SIZE = 24;

const KIND_TABS: { value: "" | SourceKind; label: string }[] = [
  { value: "", label: "Tout" },
  { value: "institut", label: "Instituts" },
  { value: "delegation", label: "Délégations" },
  { value: "journal", label: "Journal" },
  { value: "national", label: "National" },
];

export interface HomePageProps {
  initial: ArticlePage;
  lastFetchAt: number;
  errors: number;
}

export function HomePage({ initial, lastFetchAt, errors }: HomePageProps) {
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
  }).replace(/</g, "\\u003c");

  const moreLabel =
    "▾ charger " +
    Math.min(PAGE_SIZE, initial.total - initial.articles.length) +
    " de plus — " +
    pad(initial.articles.length) +
    "/" +
    pad(initial.total);

  return (
    <>
      <section class="hero">
        <div class="hero-top fade d-15">
          <span>( 01 ) — ACTUALITÉS</span>
          <span>AGRÉGATEUR D'ACTUALITÉ SCIENTIFIQUE · 2026</span>
        </div>
        <div class="hero-middle">
          <h1 class="sr-only">
            CNRS {SLASHES} FLUX — agrégateur d'actualité scientifique
          </h1>
          <div class="title-wrap" aria-hidden="true">
            <canvas id="title-canvas" />
          </div>
          <div class="hint fade d-100">SOUFFLEZ SUR LES PARTICULES</div>
        </div>
        <div class="hero-bottom">
          <div class="avail fade d-45">
            <div class="avail-label">
              <span class="pulse-dot" />COLLECTE EN CONTINU —{" "}
              {enabledOrgs.length} ORGANISMES
            </div>
            <p>
              L'actualité de la recherche française et européenne — CNRS,
              Inserm, Inria, CEA, CERN — agrégée en continu, recherchable et
              filtrable.
            </p>
          </div>
          <div class="scroll-cue fade d-7">
            <span>( DÉFILER )</span>
            <span class="fil" />
          </div>
          <div class="hero-latest fade d-55">
            <span class="hero-latest-label">DERNIÈRE SYNCHRO</span>
            <a href="/api/stats" class="hero-latest-link">{lastSync} ↗</a>
          </div>
        </div>
      </section>

      <section class="telemetry">
        <div class="wrap">
          <div class="kicker">( 02 ) — TÉLÉMÉTRIE DU COLLECTEUR</div>
          <div class="readout" aria-label="Télémétrie du collecteur">
            <div class="cell">
              <div class="k">Articles indexés</div>
              <div class="v">{pad(initial.total)}</div>
            </div>
            <div class="cell">
              <div class="k">Flux suivis</div>
              <div class="v">{pad(ACTIVE_SOURCES.length, 2)}</div>
            </div>
            <div class="cell">
              <div class="k">Flux en erreur</div>
              <div class={errors > 0 ? "v bad" : "v"}>{pad(errors, 2)}</div>
            </div>
            <div class="cell">
              <div class="k">Dernière synchro</div>
              <div class="v quiet">{lastSync}</div>
            </div>
          </div>
        </div>
      </section>

      <section class="home-explorer">
        <div class="wrap">
          <div class="section-head explorer-head">
            <div>
              <div class="kicker">( 03 ) — ACTUALITÉS</div>
              <h2>Ce que publie la recherche</h2>
            </div>
            <OrgStrip />
          </div>

          <section id="news-explorer">
            <div class="console">
              <div class="searchrow">
                <span class="prompt">▸</span>
                <input
                  id="ex-q"
                  type="search"
                  placeholder="Rechercher dans les actualités… (titre, résumé, thème)"
                  aria-label="Rechercher"
                />
              </div>
              <div class="filterrow">
                <div class="tabs" role="tablist" id="ex-tabs">
                  {KIND_TABS.filter(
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

                <select id="ex-org" aria-label="Filtrer par organisme">
                  <option value="">Organisme : tous</option>
                  {enabledOrgs.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </select>

                <select id="ex-source" aria-label="Filtrer par source">
                  <option value="">Source : toutes</option>
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>{s.shortName}</option>
                  ))}
                </select>

                {regions.length > 0 && (
                  <select id="ex-region" aria-label="Filtrer par région">
                    <option value="">Région : toutes</option>
                    {regions.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                )}

                <select id="ex-theme" aria-label="Filtrer par thème">
                  <option value="">Thème : tous</option>
                  {themes.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>

                <button type="button" class="reset" id="ex-reset" hidden>
                  ✕ Réinitialiser
                </button>
              </div>
            </div>

            <div class="status">
              <span id="ex-status-text">
                ( <span class="n" id="ex-count">{pad(initial.total)}</span>{" "}
                ) — résultat{initial.total > 1 ? "s" : ""}
                <span class="cursor" />
              </span>
              <span id="ex-sort">tri : date ↓</span>
            </div>

            <div class="empty" id="ex-empty" hidden={initial.articles.length > 0}>
              <b>∅ aucun signal</b>
              <br />
              <br />
              Aucun article ne correspond à ces critères.
            </div>

            <div class="grid" id="ex-grid" hidden={initial.articles.length === 0}>
              {initial.articles.map((article, i) => (
                <ArticleCard
                  key={article.id}
                  article={article}
                  source={sourceById.get(article.sourceId)}
                  index={i}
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
