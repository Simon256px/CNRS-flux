// deno-lint-ignore-file -- script navigateur (window, DOM)
// Commun à toutes les pages : fond animé, horloge (heure française), en-tête, retour en haut, titre en particules (accueil).
import { createFlowField } from "./flow-field.js";

const bg = document.getElementById("bg-canvas");
if (bg) {
  createFlowField(bg, {
    blur: parseFloat(bg.dataset.blur ?? "16"),
    speed: parseFloat(bg.dataset.speed ?? "1"),
    opacity: parseFloat(bg.dataset.opacity ?? "0.9"),
  });
}

// En-tête : léger fond dépoli au défilement.
const header = document.getElementById("site-header");
if (header) {
  const onScroll = () =>
    header.classList.toggle("is-scrolled", window.scrollY > 18);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

// Horloge — mise en pause quand l'onglet est caché (sobriété).
const clocks = document.querySelectorAll(".js-clock");
if (clocks.length) {
  let timer = 0;
  const tick = () => {
    const h = new Date().toLocaleTimeString("fr-FR", {
      timeZone: "Europe/Paris",
      hour12: false,
    });
    for (const el of clocks) el.textContent = h;
  };
  const start = () => {
    tick();
    timer = setInterval(tick, 1000);
  };
  const stop = () => clearInterval(timer);
  start();
  document.addEventListener(
    "visibilitychange",
    () => document.hidden ? stop() : start(),
  );
}

document.getElementById("to-top")?.addEventListener("click", (e) => {
  e.preventDefault();
  scrollTo({ top: 0, behavior: "smooth" });
});

// Accueil : titre « CNRS // FLUX » en particules + accélérateur de particules.
const cv = document.getElementById("title-canvas");
if (cv) {
  const { initTitleParticles } = await import("./title-particles.js");
  initTitleParticles(cv);
}
