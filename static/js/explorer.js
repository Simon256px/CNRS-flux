// Console interactive de recherche, filtrage et pagination pour CNRS//FLUX.
const root = document.getElementById("news-explorer");
const dataEl = document.getElementById("explorer-data");
if (root && dataEl) {
  const boot = JSON.parse(dataEl.textContent || "{}");
  const PAGE_SIZE = boot.pageSize || 24;
  const IS_EN = boot.lang === "en";
  const sourceById = new Map((boot.sources || []).map((s) => [s.id, s]));

  const KIND_ACCENT = {
    national: "#E9E9E4",
    journal: "#38BDF8",
    institut: "#A25788",
    delegation: "#D84122",
    laboratoire: "#F2AE9E",
  };
  const KIND_LABEL = IS_EN
    ? { national: "National", journal: "Journal", institut: "Institute", delegation: "Delegation", laboratoire: "Laboratory" }
    : { national: "National", journal: "Journal", institut: "Institut", delegation: "Délégation", laboratoire: "Laboratoire" };
  const DATE_FMT = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Paris",
  });

  const pad = (n, w = 4) => String(n).padStart(w, "0");
  const formatDate = (ts) =>
    DATE_FMT.format(new Date(ts)).replaceAll(".", "").toUpperCase();

  const qInput = document.getElementById("ex-q");
  const tabsEl = document.getElementById("ex-tabs");
  const orgSelect = document.getElementById("ex-org");
  const sourceSelect = document.getElementById("ex-source");
  const regionSelect = document.getElementById("ex-region");
  const themeSelect = document.getElementById("ex-theme");
  const resetBtn = document.getElementById("ex-reset");
  const statusEl = document.getElementById("ex-status-text");
  const sortEl = document.getElementById("ex-sort");
  const emptyEl = document.getElementById("ex-empty");
  const gridEl = document.getElementById("ex-grid");
  const moreBtn = document.getElementById("ex-more");

  const state = {
    q: "",
    org: "",
    kind: "",
    source: "",
    region: "",
    theme: "",
    total: boot.total || 0,
    loaded: boot.loaded || 0,
    loading: false,
  };

  let abortCtrl = null;
  let debounceTimer = 0;

  function renderCard(article, index) {
    const src = sourceById.get(article.sourceId);
    const accent = src ? KIND_ACCENT[src.kind] : "var(--accent)";
    const a = document.createElement("a");
    a.className = "card";
    a.href = article.link;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = article.title;

    const head = document.createElement("div");
    head.className = "card-head";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.style.setProperty("--accent", accent);
    const pip = document.createElement("span");
    pip.className = "pip";
    badge.append(pip, document.createTextNode(src ? src.shortName : article.sourceId));
    const time = document.createElement("time");
    time.dateTime = new Date(article.publishedAt).toISOString();
    time.textContent = formatDate(article.publishedAt);
    head.append(badge, time);
    a.append(head);

    if (article.image) {
      const thumb = document.createElement("div");
      thumb.className = "thumb";
      const img = document.createElement("img");
      img.src = article.image;
      img.alt = "";
      img.loading = "lazy";
      thumb.append(img);
      a.append(thumb);
    } else {
      const thumb = document.createElement("div");
      thumb.className = "thumb notext";
      const idx = document.createElement("span");
      idx.className = "idx";
      idx.textContent = (IS_EN ? "#" : "N°") + pad(index + 1);
      const lbl = document.createElement("span");
      lbl.className = "lbl";
      lbl.textContent = (src ? KIND_LABEL[src.kind] : (IS_EN ? "feed" : "flux")) + (IS_EN ? " / text signal" : " / signal texte");
      thumb.append(idx, lbl);
      a.append(thumb);
    }

    const body = document.createElement("div");
    body.className = "card-body";
    const h3 = document.createElement("h3");
    h3.textContent = article.title;
    body.append(h3);
    if (article.summary) {
      const p = document.createElement("p");
      p.textContent = article.summary;
      body.append(p);
    }
    a.append(body);

    const foot = document.createElement("div");
    foot.className = "card-foot";
    const tags = document.createElement("span");
    tags.className = "tags";
    for (const t of (article.themes || []).slice(0, 3)) {
      const tag = document.createElement("span");
      tag.className = "tag";
      tag.textContent = t;
      tags.append(tag);
    }
    const go = document.createElement("span");
    go.className = "go";
    go.textContent = IS_EN ? "READ ↗" : "LIRE ↗";
    foot.append(tags, go);
    a.append(foot);

    return a;
  }

  function updateChrome() {
    const filtered = Boolean(
      state.q || state.org || state.kind || state.source || state.region || state.theme,
    );
    resetBtn.hidden = !filtered;

    statusEl.replaceChildren();
    statusEl.append(document.createTextNode("( "));
    const n = document.createElement("span");
    n.className = "n";
    n.textContent = pad(state.total);
    statusEl.append(
      n,
      document.createTextNode(
        " ) — " + (IS_EN ? "result" : "résultat") + (state.total > 1 ? "s" : "") + (state.loading ? (IS_EN ? " — querying" : " — interrogation") : ""),
      ),
    );
    const cur = document.createElement("span");
    cur.className = "cursor";
    statusEl.append(cur);

    sortEl.textContent = (IS_EN ? "sort: " : "tri : ") + (state.q ? (IS_EN ? "relevance" : "pertinence") : "date ↓");

    emptyEl.hidden = state.loaded > 0 || state.loading;
    gridEl.hidden = state.loaded === 0 && !state.loading;

    if (state.loaded < state.total) {
      moreBtn.hidden = false;
      moreBtn.disabled = state.loading;
      moreBtn.textContent = state.loading
        ? (IS_EN ? "▚ loading…" : "▚ chargement…")
        : (IS_EN ? "▾ load " : "▾ charger ") + Math.min(PAGE_SIZE, state.total - state.loaded) + (IS_EN ? " more — " : " de plus — ") + pad(state.loaded) + "/" + pad(state.total);
    } else {
      moreBtn.hidden = true;
    }
  }

  async function load(offset, append) {
    if (abortCtrl) abortCtrl.abort();
    abortCtrl = new AbortController();
    state.loading = true;
    updateChrome();

    try {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (state.q) params.set("q", state.q);
      if (state.org) params.set("org", state.org);
      if (state.kind) params.set("kind", state.kind);
      if (state.source) params.set("source", state.source);
      if (state.region) params.set("region", state.region);
      if (state.theme) params.set("theme", state.theme);

      const res = await fetch("/api/articles?" + params.toString(), {
        signal: abortCtrl.signal,
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const page = await res.json();

      if (!append) {
        gridEl.replaceChildren();
        state.loaded = 0;
      }
      const frag = document.createDocumentFragment();
      for (let i = 0; i < page.articles.length; i++) {
        frag.append(renderCard(page.articles[i], state.loaded + i));
      }
      gridEl.append(frag);
      state.loaded += page.articles.length;
      state.total = page.total;
      state.loading = false;
      updateChrome();
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      console.error("[explorer]", err);
      state.loading = false;
      updateChrome();
    }
  }

  function triggerFilter(delayMs = 0) {
    clearTimeout(debounceTimer);
    if (delayMs > 0) {
      debounceTimer = setTimeout(() => load(0, false), delayMs);
    } else {
      load(0, false);
    }
  }

  qInput?.addEventListener("input", () => {
    state.q = qInput.value;
    triggerFilter(280);
  });

  tabsEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("button.tab");
    if (!btn) return;
    state.kind = btn.dataset.kind || "";
    for (const b of tabsEl.querySelectorAll("button.tab")) {
      b.classList.toggle("on", b === btn);
    }
    triggerFilter(0);
  });

  orgSelect?.addEventListener("change", () => { state.org = orgSelect.value; triggerFilter(0); });
  sourceSelect?.addEventListener("change", () => { state.source = sourceSelect.value; triggerFilter(0); });
  regionSelect?.addEventListener("change", () => { state.region = regionSelect.value; triggerFilter(0); });
  themeSelect?.addEventListener("change", () => { state.theme = themeSelect.value; triggerFilter(0); });

  resetBtn?.addEventListener("click", () => {
    state.q = ""; state.org = ""; state.kind = "";
    state.source = ""; state.region = ""; state.theme = "";
    if (qInput) qInput.value = "";
    if (orgSelect) orgSelect.value = "";
    if (sourceSelect) sourceSelect.value = "";
    if (regionSelect) regionSelect.value = "";
    if (themeSelect) themeSelect.value = "";
    for (const b of tabsEl.querySelectorAll("button.tab")) {
      b.classList.toggle("on", (b.dataset.kind || "") === "");
    }
    triggerFilter(0);
  });

  moreBtn?.addEventListener("click", () => {
    if (!state.loading) load(state.loaded, true);
  });
}
