import type { PropsWithChildren } from "hono/jsx";
import { SiteFooter } from "./Chrome.tsx";
import { SLASHES } from "../lib/display.ts";
import type { Lang } from "./render.tsx";

export interface LayoutProps {
  path: string;
  includeExplorer?: boolean;
  lang: Lang;
}

export function Layout({
  path,
  includeExplorer,
  lang,
  children,
}: PropsWithChildren<LayoutProps>) {
  const isEn = lang === "en";
  const onHome = path === "/";
  const onSources = path.startsWith("/sources");
  const basePath = onSources ? "/sources" : "/";
  const frHref = basePath + "?lang=fr";
  const enHref = basePath + "?lang=en";
  const homeHref = isEn ? "/?lang=en" : "/";
  const sourcesHref = isEn ? "/sources?lang=en" : "/sources";

  return (
    <html lang={lang}>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>
          {isEn
            ? "CNRS//FLUX — Scientific news aggregator"
            : "CNRS//FLUX — Agrégateur d'actualité scientifique"}
        </title>
        <meta
          name="description"
          content={isEn
            ? "French and European research news — CNRS, Inserm, Inria, CEA, CERN — aggregated, searchable, and filterable."
            : "L'actualité de la recherche française et européenne — CNRS, Inserm, Inria, CEA, CERN — agrégée, recherchable et filtrable."}
        />
        <meta name="theme-color" content="#0A0A0C" />
        <link rel="alternate" hreflang="fr" href={"https://flux.simoncourtois.com" + basePath} />
        <link rel="alternate" hreflang="en" href={"https://flux.simoncourtois.com" + enHref} />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
        <link
          rel="preload"
          href="/fonts/jetbrains-mono-var.woff2"
          as="font"
          type="font/woff2"
          crossorigin="anonymous"
        />
        <link rel="stylesheet" href="/styles.css" />
      </head>
      <body id="top">
        <a href="#main-content" class="skip-link">
          {isEn ? "Skip to content" : "Aller au contenu"}
        </a>
        <div class="bg bg--home" aria-hidden="true">
          <canvas
            id="bg-canvas"
            data-blur="16"
            data-speed="1"
            data-opacity="0.92"
          />
          <div class="veil-a" />
          <div class="veil-b" />
        </div>
        <div class="grain" aria-hidden="true" />
        <header class="site-header" id="site-header">
          <a href={homeHref} class="brand">
            CNRS <span class="brand-sep">{SLASHES}</span> FLUX
          </a>
          <nav aria-label={isEn ? "Main navigation" : "Navigation principale"}>
            <a
              href={homeHref}
              class={onHome ? "active" : ""}
              aria-current={onHome ? "page" : undefined}
            >
              {isEn ? "NEWS" : "ACTUALITÉS"}
            </a>
            <a
              href={sourcesHref}
              class={onSources ? "active" : ""}
              aria-current={onSources ? "page" : undefined}
            >
              SOURCES
            </a>
            <a href="/api/stats">API ↗</a>
            <a
              href={isEn ? "https://simoncourtois.com/en/" : "https://simoncourtois.com/"}
              target="_blank"
              rel="noopener"
              class="nav-extra"
            >
              SIMON COURTOIS ↗
            </a>
          </nav>
          <div class="right">
            <span class="lang-switch" aria-label={isEn ? "Language" : "Langue"}>
              <a
                href={frHref}
                class={!isEn ? "active" : ""}
                aria-current={!isEn ? "true" : undefined}
                hreflang="fr"
                lang="fr"
              >
                FR
              </a>
              <span class="lang-sep" aria-hidden="true">/</span>
              <a
                href={enHref}
                class={isEn ? "active" : ""}
                aria-current={isEn ? "true" : undefined}
                hreflang="en"
                lang="en"
              >
                EN
              </a>
            </span>
            <span class="clock">
              PARIS — <span class="js-clock">··:··:··</span>
            </span>
          </div>
        </header>
        <main id="main-content">{children}</main>
        <SiteFooter lang={lang} />
        <script type="module" src="/js/site.js" />
        {includeExplorer && <script type="module" src="/js/explorer.js" />}
      </body>
    </html>
  );
}
