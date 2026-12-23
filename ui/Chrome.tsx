/**
 * Chrome commun du site : bandeau des organismes et pied de page.
 */
import { ACTIVE_SOURCES, ORGANIZATIONS } from "../collector/sources.ts";

export function OrgStrip() {
  const enabled = ORGANIZATIONS.filter((o) => o.enabled);
  return (
    <div class="orgbar">
      <span class="orgbar-label">SYNC AUTO /30 MIN</span>
      <a
        href="/sources"
        class="orgchip on"
        title={enabled.map((o) => o.name).join(" · ")}
      >
        <b>● {enabled.length} organismes</b>
        {" · " + ACTIVE_SOURCES.length + " flux"}
      </a>
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer class="site-footer">
      <div class="footer-left">
        <span>©2026 CNRS//FLUX</span>
        <span class="footer-sep">·</span>
        <span>Données : flux RSS publics des organismes</span>
      </div>
      <span class="stack">
        Propulsé par{" "}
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
          CODE SOURCE ↗
        </a>
        <span class="footer-sep">·</span>
        <a href="#top" id="to-top">HAUT ↑</a>
      </span>
    </footer>
  );
}
