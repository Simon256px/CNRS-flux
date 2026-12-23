import { html } from "hono/html";
import type { ArticlePage, FeedMeta } from "../lib/types.ts";
import { Layout } from "./Layout.tsx";
import { HomePage } from "./HomePage.tsx";
import { SourcesPage } from "./SourcesPage.tsx";

export function renderHomePage(props: {
  initial: ArticlePage;
  lastFetchAt: number;
  errors: number;
}) {
  return html`<!DOCTYPE html>${(
    <Layout path="/" includeExplorer>
      <HomePage
        initial={props.initial}
        lastFetchAt={props.lastFetchAt}
        errors={props.errors}
      />
    </Layout>
  )}`;
}

export function renderSourcesPage(props: {
  metas: Map<string, FeedMeta>;
  counts: Map<string, number>;
}) {
  return html`<!DOCTYPE html>${(
    <Layout path="/sources">
      <SourcesPage metas={props.metas} counts={props.counts} />
    </Layout>
  )}`;
}
