/**
 * Chrome commun du site : bandeau des organismes et pied de page.
 */
import { ACTIVE_SOURCES, ORGANIZATIONS } from "../collector/sources.ts";
import type { Lang } from "./render.tsx";

export function OrgStrip({ lang = "fr" }: { lang?: Lang }) {
  const isEn = lang === "en";
  const enabled = ORGANIZATIONS.filter((o) => o.enabled);
  return (
    <div class="orgbar">
      <span class="orgbar-label">
        {isEn ? "AUTO SYNC /30 MIN" : "SYNC AUTO /30 MIN"}
      </span>
      <a
        href={isEn ? "/sources?lang=en" : "/sources"}
        class="orgchip on"
        title={enabled.map((o) => o.name).join(" · ")}
      >
        <b>
          ● {enabled.length} {isEn ? "organizations" : "organismes"}
        </b>
        {" · " + ACTIVE_SOURCES.length + (isEn ? " feeds" : " flux")}
      </a>
    </div>
  );
}

export function SiteFooter({ lang = "fr" }: { lang?: Lang }) {
  const isEn = lang === "en";
  return (
    <footer class="site-footer">
      <div class="footer-left">
        <span>©2026 CNRS//FLUX</span>
        <span class="footer-sep">·</span>
        <span>
          {isEn
            ? "Data: public RSS feeds from research institutions"
            : "Données : flux RSS publics des organismes"}
        </span>
      </div>
      <span class="stack">
        {isEn ? "Powered by " : "Propulsé par "}
        <a href="https://bun.sh" target="_blank" rel="noopener">Bun 1.5</a>
        {" / "}
        <a href="https://hono.dev" target="_blank" rel="noopener">Hono</a>
        {" / SQLite"}
      </span>
      <span class="top-link">
        <a
          href="https://github.com/simon256px/CNRS-flux"
          target="_blank"
          rel="noopener"
        >
          {isEn ? "SOURCE CODE ↗" : "CODE SOURCE ↗"}
        </a>
        <span class="footer-sep">·</span>
        <a href="#top" id="to-top">{isEn ? "TOP ↑" : "HAUT ↑"}</a>
      </span>
    </footer>
  );
}
