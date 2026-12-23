import { ACTIVE_SOURCES, ORGANIZATIONS } from "../collector/sources.ts";
import type { FeedMeta, Source, SourceKind } from "../lib/types.ts";
import { formatDate, formatTime, KIND_ACCENT, pad } from "../lib/display.ts";
import { OrgStrip } from "./Chrome.tsx";
import type { Lang } from "./render.tsx";

const GROUPS: SourceKind[] = ["national", "journal", "institut", "delegation"];

const GROUP_LABEL: Record<Lang, Record<SourceKind, string>> = {
  fr: {
    national: "Flux nationaux",
    journal: "Médias scientifiques",
    institut: "Instituts thématiques",
    delegation: "Délégations régionales",
    laboratoire: "Laboratoires",
  },
  en: {
    national: "National feeds",
    journal: "Scientific media",
    institut: "Thematic institutes",
    delegation: "Regional delegations",
    laboratoire: "Laboratories",
  },
};

function SourceRow({
  source,
  meta,
  count,
  lang,
}: {
  source: Source;
  meta?: FeedMeta;
  count: number;
  lang: Lang;
}) {
  const isEn = lang === "en";
  const error = meta?.lastStatus === "error";
  const dotStyle = error
    ? ""
    : "background: " + KIND_ACCENT[source.kind] + "; box-shadow: 0 0 8px " + KIND_ACCENT[source.kind];
  return (
    <a
      class="srcrow"
      href={source.feedUrl}
      target="_blank"
      rel="noopener noreferrer"
      title={(isEn ? "RSS feed — " : "Flux RSS — ") + source.feedUrl}
    >
      <span class={"st " + (error ? "err" : "")} style={dotStyle} />
      <span>
        <div class="id">{source.shortName}</div>
        <div class="desc">
          {source.name}
          {source.region ? " — " + source.region : ""}
        </div>
      </span>
      <span class="meta">
        <div>
          <span class="n">{count}</span> art.
        </div>
        <div>
          {error
            ? "⚠ " + (meta?.lastError ?? (isEn ? "error" : "erreur"))
            : meta
            ? "sync " + formatDate(meta.lastFetchAt) + " " + formatTime(meta.lastFetchAt)
            : isEn ? "never collected" : "jamais collecté"}
        </div>
      </span>
    </a>
  );
}

export function SourcesPage({
  metas,
  counts,
  lang,
}: {
  metas: Map<string, FeedMeta>;
  counts: Map<string, number>;
  lang: Lang;
}) {
  const isEn = lang === "en";
  const groups = GROUPS.map((kind) => ({
    kind,
    list: ACTIVE_SOURCES.filter((s) => s.kind === kind),
  })).filter((g) => g.list.length > 0);
  const orgCount = ORGANIZATIONS.filter((o) => o.enabled).length;

  return (
    <>
      <section class="page-head">
        <div class="wrap">
          <div class="kicker">( 01 ) — SOURCES</div>
          <div class="page-head-row">
            <h1>{isEn ? "Feed network" : "Réseau de flux"}</h1>
            <OrgStrip lang={lang} />
          </div>
          <p class="lead">
            {isEn
              ? `${pad(ACTIVE_SOURCES.length, 2)} public RSS feeds, ${orgCount} organizations, collected every 30 minutes.`
              : `${pad(ACTIVE_SOURCES.length, 2)} flux RSS publics, ${orgCount} organismes, collectés toutes les 30 minutes.`}
          </p>
        </div>
      </section>

      <div class="wrap sources-wrap">
        {groups.map(({ kind, list }, i) => (
          <section key={kind} class="src-section">
            <h2 class="sec-title">
              ( {pad(i + 2, 2)} ) — {GROUP_LABEL[lang][kind]} — {list.length}{" "}
              {isEn ? "feeds" : "flux"}
            </h2>
            <div class="srcgrid">
              {list.map((source) => (
                <SourceRow
                  key={source.id}
                  source={source}
                  meta={metas.get(source.id)}
                  count={counts.get(source.id) ?? 0}
                  lang={lang}
                />
              ))}
            </div>
          </section>
        ))}

        <section class="src-section">
          <h2 class="sec-title">
            ( {pad(groups.length + 2, 2)} ) —{" "}
            {isEn ? "Network expansion — coming soon" : "Extension du réseau — à venir"}
          </h2>
          <div class="soon">
            {ORGANIZATIONS.filter((o) => !o.enabled).map((org) => (
              <span key={org.id} class="chip" title={org.fullName}>
                ○ {org.name}
              </span>
            ))}
            <span class="chip">
              ○ {isEn ? "CNRS laboratories" : "Laboratoires CNRS"}
            </span>
          </div>
        </section>
      </div>
    </>
  );
}
