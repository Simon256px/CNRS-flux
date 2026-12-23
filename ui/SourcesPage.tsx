import { ACTIVE_SOURCES, ORGANIZATIONS } from "../collector/sources.ts";
import type { FeedMeta, Source, SourceKind } from "../lib/types.ts";
import { formatDate, formatTime, KIND_ACCENT, pad } from "../lib/display.ts";
import { OrgStrip } from "./Chrome.tsx";

const GROUPS: SourceKind[] = ["national", "journal", "institut", "delegation"];

const GROUP_LABEL: Record<SourceKind, string> = {
  national: "Flux nationaux",
  journal: "Médias scientifiques",
  institut: "Instituts thématiques",
  delegation: "Délégations régionales",
  laboratoire: "Laboratoires",
};

function SourceRow({
  source,
  meta,
  count,
}: {
  source: Source;
  meta?: FeedMeta;
  count: number;
}) {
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
      title={"Flux RSS — " + source.feedUrl}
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
            ? "⚠ " + (meta?.lastError ?? "erreur")
            : meta
            ? "sync " + formatDate(meta.lastFetchAt) + " " + formatTime(meta.lastFetchAt)
            : "jamais collecté"}
        </div>
      </span>
    </a>
  );
}

export function SourcesPage({
  metas,
  counts,
}: {
  metas: Map<string, FeedMeta>;
  counts: Map<string, number>;
}) {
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
            <h1>Réseau de flux</h1>
            <OrgStrip />
          </div>
          <p class="lead">
            {pad(ACTIVE_SOURCES.length, 2)} flux RSS publics, {orgCount}{" "}
            organismes, collectés toutes les 30 minutes.
          </p>
        </div>
      </section>

      <div class="wrap sources-wrap">
        {groups.map(({ kind, list }, i) => (
          <section key={kind} class="src-section">
            <h2 class="sec-title">
              ( {pad(i + 2, 2)} ) — {GROUP_LABEL[kind]} — {list.length} flux
            </h2>
            <div class="srcgrid">
              {list.map((source) => (
                <SourceRow
                  key={source.id}
                  source={source}
                  meta={metas.get(source.id)}
                  count={counts.get(source.id) ?? 0}
                />
              ))}
            </div>
          </section>
        ))}

        <section class="src-section">
          <h2 class="sec-title">
            ( {pad(groups.length + 2, 2)} ) — Extension du réseau — à venir
          </h2>
          <div class="soon">
            {ORGANIZATIONS.filter((o) => !o.enabled).map((org) => (
              <span key={org.id} class="chip" title={org.fullName}>
                ○ {org.name}
              </span>
            ))}
            <span class="chip">○ Laboratoires CNRS</span>
          </div>
        </section>
      </div>
    </>
  );
}
