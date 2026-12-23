import type { Article } from "../lib/types.ts";
import {
  formatDate,
  KIND_ACCENT,
  KIND_LABEL,
  pad,
  type SourceRef,
} from "../lib/display.ts";
import type { Lang } from "./render.tsx";

const KIND_LABEL_EN: Record<string, string> = {
  national: "National",
  journal: "Journal",
  institut: "Institute",
  delegation: "Delegation",
  laboratoire: "Laboratory",
};

export interface ArticleCardProps {
  article: Article;
  source?: SourceRef;
  index: number;
  lang?: Lang;
}

export function ArticleCard({ article, source, index, lang = "fr" }: ArticleCardProps) {
  const isEn = lang === "en";
  const accent = source ? KIND_ACCENT[source.kind] : "var(--accent)";
  const tags = article.themes.slice(0, 3);
  const kindText = source
    ? (isEn ? (KIND_LABEL_EN[source.kind] ?? KIND_LABEL[source.kind]) : KIND_LABEL[source.kind])
    : (isEn ? "feed" : "flux");

  return (
    <a
      class="card"
      href={article.link}
      target="_blank"
      rel="noopener noreferrer"
      title={article.title}
    >
      <div class="card-head">
        <span class="badge" style={"--accent: " + accent}>
          <span class="pip" />
          {source?.shortName ?? article.sourceId}
        </span>
        <time datetime={new Date(article.publishedAt).toISOString()}>
          {formatDate(article.publishedAt)}
        </time>
      </div>

      {article.image
        ? (
          <div class="thumb">
            <img src={article.image} alt="" loading="lazy" />
          </div>
        )
        : (
          <div class="thumb notext">
            <span class="idx">{isEn ? "#" : "N°"}{pad(index + 1)}</span>
            <span class="lbl">
              {kindText} / {isEn ? "text signal" : "signal texte"}
            </span>
          </div>
        )}

      <div class="card-body">
        <h3>{article.title}</h3>
        {article.summary && <p>{article.summary}</p>}
      </div>

      <div class="card-foot">
        <span class="tags">
          {tags.map((t) => <span key={t} class="tag">{t}</span>)}
        </span>
        <span class="go">{isEn ? "READ ↗" : "LIRE ↗"}</span>
      </div>
    </a>
  );
}
