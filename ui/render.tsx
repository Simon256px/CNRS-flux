import { html } from "hono/html";
import type { ArticlePage, FeedMeta } from "../lib/types.ts";
import { Layout } from "./Layout.tsx";
import { HomePage } from "./HomePage.tsx";
import { SourcesPage } from "./SourcesPage.tsx";

export type Lang = "fr" | "en";

export function renderHomePage(props: {
  initial: ArticlePage;
  lastFetchAt: number;
  errors: number;
  lang: Lang;
}) {
  return html`<!DOCTYPE html>${(
    <Layout path="/" includeExplorer lang={props.lang}>
      <HomePage
        initial={props.initial}
        lastFetchAt={props.lastFetchAt}
        errors={props.errors}
        lang={props.lang}
      />
    </Layout>
  )}`;
}

export function renderSourcesPage(props: {
  metas: Map<string, FeedMeta>;
  counts: Map<string, number>;
  lang: Lang;
}) {
  return html`<!DOCTYPE html>${(
    <Layout path="/sources" lang={props.lang}>
      <SourcesPage metas={props.metas} counts={props.counts} lang={props.lang} />
    </Layout>
  )}`;
}
