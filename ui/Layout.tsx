import type { PropsWithChildren } from "hono/jsx";
import { SiteFooter } from "./Chrome.tsx";
import { SLASHES } from "../lib/display.ts";

export interface LayoutProps {
  path: string;
  includeExplorer?: boolean;
}

export function Layout({
  path,
  includeExplorer,
  children,
}: PropsWithChildren<LayoutProps>) {
  const onHome = path === "/";
  const onSources = path.startsWith("/sources");

  return (
    <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>CNRS//FLUX — Agrégateur d'actualité scientifique</title>
        <meta
          name="description"
          content="L'actualité de la recherche française et européenne — CNRS, Inserm, Inria, CEA, CERN — agrégée, recherchable et filtrable."
        />
        <meta name="theme-color" content="#0A0A0C" />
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
        <a href="#main-content" class="skip-link">Aller au contenu</a>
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
          <a href="/" class="brand">
            CNRS <span class="brand-sep">{SLASHES}</span> FLUX
          </a>
          <nav aria-label="Navigation principale">
            <a
              href="/"
              class={onHome ? "active" : ""}
              aria-current={onHome ? "page" : undefined}
            >
              ACTUALITÉS
            </a>
            <a
              href="/sources"
              class={onSources ? "active" : ""}
              aria-current={onSources ? "page" : undefined}
            >
              SOURCES
            </a>
            <a href="/api/stats">API ↗</a>
            <a
              href="https://simoncourtois.com/"
              target="_blank"
              rel="noopener"
              class="nav-extra"
            >
              SIMON COURTOIS ↗
            </a>
          </nav>
          <div class="right">
            <span class="clock">
              FR — <span class="js-clock">··:··:··</span>
            </span>
          </div>
        </header>
        <main id="main-content">{children}</main>
        <SiteFooter />
        <script type="module" src="/js/site.js" />
        {includeExplorer && <script type="module" src="/js/explorer.js" />}
      </body>
    </html>
  );
}
