// deno-lint-ignore-file -- script navigateur (window, DOM)
// Titre « CNRS // FLUX » en particules interactives :
// - Survol : souffle sur les particules
// - 1er clic : anneau d'accélérateur de particules (synchrotron) qui grandit depuis le clic, deux faisceaux
//   contre-rotatifs (cyan #38BDF8 / corail #D84122) de plus en plus rapides, lueur Cherenkov ; il aspire
//   les particules du titre et les filets du fond météo dans son champ magnétique (window.__collider)
// - 2e clic (ou énergie critique / Échap) : collision à haute énergie -> gerbe façon chambre à bulles /
//   event display du LHC (traces courbes, spirales d'électrons, désintégrations en V, étincelles Cherenkov)
//   -> les blocs du site explosent puis se réassemblent proprement.
export function initTitleParticles(cv) {
  const wrap = cv.parentElement, ctx = cv.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PAL = [[240, 249, 255], [56, 189, 248], [37, 99, 235], [2, 132, 199], [
    125,
    211,
    252,
  ]];
  const STOPS = [0, 0.3, 0.55, 0.8, 1];
  const CYAN = [56, 189, 248], CORAL = [216, 65, 34], PRUNE = [162, 87, 136];
  const PAD = 160;
  const sprites = {}, mouse = { x: -1e5, y: -1e5 };
  let parts = [], W = 0, H = 0, dpr = 1, raf = 0, t = 0, roT = 0, lastNow = 0;

  // Overlay 2D plein écran : anneau, faisceaux, collision, traces
  const fxCanvas = document.createElement("canvas");
  fxCanvas.setAttribute("aria-hidden", "true");
  Object.assign(fxCanvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "60",
  });
  document.body.appendChild(fxCanvas);
  const fx = fxCanvas.getContext("2d");
  let fxDpr = 1, fxW = 0, fxH = 0;

  const resizeFx = () => {
    fxDpr = Math.min(2, window.devicePixelRatio || 1);
    fxW = fxCanvas.width = Math.max(4, (window.innerWidth * fxDpr) | 0);
    fxH = fxCanvas.height = Math.max(4, (window.innerHeight * fxDpr) | 0);
  };
  resizeFx();

  // Phases : "idle" | "growing" | "focus" | "collision" | "reassemble"
  const cl = {
    active: false,
    phase: "idle",
    x: 0,
    y: 0,
    r: 0,
    targetR: 0,
    phaseT: 0,
    flash: 0,
    shockR: 0,
    ang: 0,
    omega: 0,
    energy: 0,
    focusR0: 0,
  };
  window.__collider = cl;

  let tracks = [], sparks = [], cherenkov = [], towers = [];
  let explodedEls = [];
  let eventNo = 0;

  const lerp = (a, b, u) => a + (b - a) * u;
  const clamp01 = (u) => Math.min(1, Math.max(0, u));
  const smooth = (a, b, x) => {
    const u = clamp01((x - a) / (b - a));
    return u * u * (3 - 2 * u);
  };
  const rgba = (c, a) =>
    "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a.toFixed(3) + ")";
  const colU = (u) => {
    u = Math.min(1, Math.max(0, u));
    let i = 1;
    while (STOPS[i] < u) i++;
    const a = PAL[i - 1],
      b = PAL[i],
      k = (u - STOPS[i - 1]) / (STOPS[i] - STOPS[i - 1]);
    return [
      lerp(a[0], b[0], k) | 0,
      lerp(a[1], b[1], k) | 0,
      lerp(a[2], b[2], k) | 0,
    ];
  };
  const sprite = (rgb, r) => {
    const key = rgb.join() + "|" + r;
    let s = sprites[key];
    if (s) return s;
    s = document.createElement("canvas");
    const d = Math.ceil(r * 2) + 2;
    s.width = s.height = d;
    const c = s.getContext("2d");
    c.fillStyle = "rgb(" + rgb.join() + ")";
    c.beginPath();
    c.arc(d / 2, d / 2, r, 0, 6.2832);
    c.fill();
    return sprites[key] = s;
  };

  const build = () => {
    const rct = wrap.getBoundingClientRect();
    if (rct.width < 60) return;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const padPx = (PAD * dpr) | 0;
    const innerW = (rct.width * dpr) | 0;
    const innerH = (rct.height * dpr) | 0;
    W = cv.width = innerW + padPx * 2;
    H = cv.height = innerH + padPx * 2;
    const off = document.createElement("canvas");
    off.width = innerW;
    off.height = innerH;
    const oc = off.getContext("2d", { willReadFrequently: true });
    const font = (s) =>
      "900 " + s + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
    // Deux mises en page : « CNRS // FLUX » sur une ligne, ou « CNRS » / « // FLUX » sur deux (écrans étroits).
    const layouts = [
      { lines: [[["CNRS ", 0], ["//", 1], [" FLUX", 0]]], cap: 0.66 },
      { lines: [[["CNRS", 0]], [["//", 1], [" FLUX", 0]]], cap: 0.4 },
    ];
    oc.font = font(100);
    const lineW = (ln, s) => {
      oc.font = font(100);
      return ln.reduce(
        (acc, seg) => acc + oc.measureText(seg[0]).width * s / 100,
        0,
      );
    };
    let best = null;
    for (const L of layouts) {
      oc.font = font(100);
      const widest = Math.max(...L.lines.map((ln) => lineW(ln, 100)));
      const fsL = Math.min(100 * (innerW * 0.94) / widest, innerH * L.cap);
      if (!best || fsL > best.fs) best = { L, fs: fsL };
    }
    const fs = best.fs, lines = best.L.lines;
    oc.font = font(fs);
    oc.textAlign = "left";
    const hL = fs * 0.72, gapL = fs * 0.18;
    const blockH = lines.length * hL + (lines.length - 1) * gapL;
    const y0 = (innerH - blockH) / 2 + hL;
    lines.forEach((ln, k) => {
      let x = (innerW - lineW(ln, fs)) / 2;
      oc.font = font(fs);
      for (const [txt, slash] of ln) {
        oc.fillStyle = slash ? "#f00" : "#fff";
        oc.fillText(txt, x, y0 + k * (hL + gapL));
        x += oc.measureText(txt).width;
      }
    });
    const px = oc.getImageData(0, 0, innerW, innerH).data;
    const gap = Math.max(3, Math.round(fs / 34));
    parts = [];
    for (let y = 0; y < innerH; y += gap) {
      for (let x = 0; x < innerW; x += gap) {
        const o = (y * innerW + x) * 4;
        if (px[o + 3] < 140) continue;
        const isSlash = px[o] > 160 && px[o + 1] < 110;
        let rgb;
        if (isSlash) {
          rgb = [[216, 65, 34], [232, 92, 52], [
            255,
            138,
            98,
          ]][(Math.random() * 3) | 0];
        } else {
          const u =
            Math.round((x / innerW + (Math.random() - 0.5) * 0.13) * 22) / 22;
          rgb = Math.random() < 0.055
            ? PAL[(Math.random() * PAL.length) | 0]
            : colU(u * 0.92);
        }
        const v = [0.82, 1, 1.2][(Math.random() * 3) | 0];
        rgb = [
          Math.min(255, (rgb[0] * v) | 0),
          Math.min(255, (rgb[1] * v) | 0),
          Math.min(255, (rgb[2] * v) | 0),
        ];
        const r = Math.max(
          1,
          Math.round(gap * (0.3 + Math.random() * 0.26) * 2) / 2,
        );
        parts.push({
          hx: padPx + x + (Math.random() - 0.5) * gap * 0.8,
          hy: padPx + y + (Math.random() - 0.5) * gap * 0.8,
          x: padPx + Math.random() * innerW,
          y: padPx + Math.random() * innerH,
          vx: 0,
          vy: 0,
          ph: Math.random() * 6.28,
          s: sprite(rgb, r),
        });
      }
    }
    if (reduced) {
      for (const p of parts) {
        p.x = p.hx;
        p.y = p.hy;
      }
      drawOnce();
    }
  };

  const drawOnce = () => {
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      ctx.drawImage(p.s, p.x - p.s.width / 2, p.y - p.s.height / 2);
    }
  };

  // ---- Explosion / réassemblage du DOM -------------------------------------------------------
  const explodeSite = (originX, originY) => {
    const selectors = [
      ".site-header",
      ".hero-top",
      ".hint",
      ".avail",
      ".scroll-cue",
      ".hero-latest",
      ".telemetry",
      ".explorer-head",
      ".console",
      ".status",
      ".grid > .card:nth-child(-n+6)",
      ".site-footer",
    ];
    explodedEls = [];
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        if (explodedEls.includes(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.bottom < -80 || r.top > window.innerHeight + 80) continue;
        const ex = r.left + r.width / 2;
        const ey = r.top + r.height / 2;
        let dx = ex - originX;
        let dy = ey - originY;
        const d = Math.hypot(dx, dy) || 1;
        dx /= d;
        dy /= d;
        const dist = 240 + Math.random() * 340;
        const rot = (Math.random() - 0.5) * 28;
        const sc = 0.72 + Math.random() * 0.2;
        el.style.willChange = "transform, opacity, filter";
        el.style.transition =
          "transform 0.75s cubic-bezier(0.12, 0.88, 0.24, 1), opacity 0.65s ease-out, filter 0.65s ease-out";
        el.style.transform = "translate3d(" + (dx * dist).toFixed(0) + "px, " +
          (dy * dist).toFixed(0) + "px, 0) rotate(" + rot.toFixed(1) +
          "deg) scale(" + sc.toFixed(2) + ")";
        el.style.opacity = "0";
        el.style.filter = "blur(6px)";
        explodedEls.push(el);
      }
    }
  };

  const reassembleSite = () => {
    for (const el of explodedEls) {
      el.style.transition =
        "transform 1.45s cubic-bezier(0.16, 1, 0.3, 1), opacity 1.15s ease-out, filter 1.1s ease-out";
      el.style.transform = "translate3d(0, 0, 0) rotate(0deg) scale(1)";
      el.style.opacity = "1";
      el.style.filter = "blur(0px)";
    }
  };

  const clearSiteInline = () => {
    for (const el of explodedEls) {
      el.style.transition = "";
      el.style.transform = "";
      el.style.opacity = "";
      el.style.filter = "";
      el.style.willChange = "";
      if (!el.getAttribute("style")) el.removeAttribute("style");
    }
    explodedEls = [];
  };

  // ---- Génération de l'événement de collision ------------------------------------------------
  const makeTrack = (x, y, theta, q, p, len, delay, dur, kind) => {
    const ds = 3 * fxDpr;
    const rho0 = p * 150 * fxDpr; // rayon de courbure (champ magnétique constant)
    const loss = kind === "e" ? 0.0011 : kind === "n" ? 0 : 0.00022;
    const xs = [x], ys = [y];
    let th = theta, px = x, py = y, pp = p, trav = 0;
    while (trav < len && pp > 0.07 && xs.length < 520) {
      th += (q / Math.max(12 * fxDpr, pp * 150 * fxDpr)) * ds;
      px += Math.cos(th) * ds;
      py += Math.sin(th) * ds;
      pp *= 1 - loss * ds;
      trav += ds;
      xs.push(px);
      ys.push(py);
    }
    const col = kind === "n"
      ? [233, 233, 228]
      : kind === "e"
      ? PRUNE
      : q > 0
      ? CYAN
      : CORAL;
    const tr = { xs, ys, n: xs.length, col, kind, delay, dur, rho0, dir: th };
    tracks.push(tr);
    return tr;
  };

  const spawnEvent = () => {
    tracks = [];
    sparks = [];
    cherenkov = [];
    towers = [];
    eventNo = 4000 + ((Math.random() * 90000) | 0);
    const cx = cl.x * fxDpr, cy = cl.y * fxDpr;
    const maxDim = Math.hypot(fxW, fxH);
    const jets = [];
    const nJets = 5;
    const j0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < nJets; i++) {
      jets.push(j0 + (i / nJets) * Math.PI * 2 + (Math.random() - 0.5) * 0.5);
    }
    const N = 58;
    for (let i = 0; i < N; i++) {
      const inJet = Math.random() < 0.62;
      const theta = inJet
        ? jets[(Math.random() * nJets) | 0] + (Math.random() - 0.5) * 0.5
        : Math.random() * Math.PI * 2;
      const roll = Math.random();
      const kind = roll < 0.12 ? "n" : roll < 0.34 ? "e" : "c";
      const q = kind === "n" ? 0 : Math.random() < 0.5 ? 1 : -1;
      const p = kind === "e"
        ? 0.22 + Math.random() * 0.3
        : Math.exp(Math.log(0.45) + Math.random() * Math.log(7));
      const len = maxDim *
        (kind === "e"
          ? 0.12 + Math.random() * 0.16
          : 0.2 + Math.random() * 0.5);
      const delay = Math.random() * 0.22;
      const dur = 0.55 + Math.random() * 0.65;
      const tr = makeTrack(cx, cy, theta, q, p, len, delay, dur, kind);
      // Désintégration en V d'une particule neutre
      if (kind === "n" && tr.n > 40) {
        const k = Math.floor(tr.n * (0.3 + Math.random() * 0.4));
        const vdir = Math.atan2(
          tr.ys[k] - tr.ys[k - 2],
          tr.xs[k] - tr.xs[k - 2],
        );
        const cDelay = tr.delay +
          tr.dur * (1 - Math.sqrt(Math.max(0, 1 - k / tr.n)));
        const spread = 0.14 + Math.random() * 0.3;
        makeTrack(
          tr.xs[k],
          tr.ys[k],
          vdir + spread,
          1,
          0.5 + Math.random() * 1.4,
          maxDim * (0.1 + Math.random() * 0.12),
          cDelay,
          0.5,
          "c",
        );
        makeTrack(
          tr.xs[k],
          tr.ys[k],
          vdir - spread,
          -1,
          0.5 + Math.random() * 1.4,
          maxDim * (0.1 + Math.random() * 0.12),
          cDelay,
          0.5,
          "c",
        );
        cherenkov.push({
          x: tr.xs[k],
          y: tr.ys[k],
          at: cDelay,
          r: 30 * fxDpr,
          col: [255, 244, 236],
        });
      }
      // Anneaux Cherenkov le long des traces rapides
      if (kind === "c" && p > 1.5 && Math.random() < 0.5 && tr.n > 30) {
        const k = Math.floor(tr.n * (0.35 + Math.random() * 0.5));
        const at = tr.delay +
          tr.dur * (1 - Math.sqrt(Math.max(0, 1 - k / tr.n)));
        cherenkov.push({
          x: tr.xs[k],
          y: tr.ys[k],
          at,
          r: (16 + Math.random() * 22) * fxDpr,
          col: [150, 220, 255],
        });
      }
    }
    // Étincelles / gerbe de photons
    for (let i = 0; i < 170; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (120 + Math.pow(Math.random(), 0.6) * maxDim * 0.55) *
        (0.7 + Math.random() * 0.6);
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.5 + Math.random() * 1.1,
        col: [
          [255, 248, 240],
          [150, 220, 255],
          [244, 168, 152],
          CORAL,
          CYAN,
        ][(Math.random() * 5) | 0],
        size: (0.8 + Math.random() * 1.8) * fxDpr,
      });
    }
    // Tours du calorimètre (dépôts d'énergie à la sortie des jets)
    const calR = Math.min(fxW, fxH) * 0.36;
    for (const j of jets) {
      for (let k = -3; k <= 3; k++) {
        const a = j + k * 0.045 + (Math.random() - 0.5) * 0.02;
        towers.push({
          a,
          len: (1 - Math.abs(k) / 4) * (10 + Math.random() * 46) * fxDpr,
          col: k % 2 ? CYAN : CORAL,
          at: 0.7 + Math.random() * 0.4,
        });
      }
    }
    towers.calR = calR;
  };

  const triggerFocus = () => {
    if (cl.phase !== "growing") return;
    cl.phase = "focus";
    cl.phaseT = 0;
    cl.focusR0 = cl.r;
  };

  const triggerCollision = () => {
    cl.phase = "collision";
    cl.active = false;
    cl.phaseT = 0;
    cl.flash = 1;
    cl.shockR = 20 * fxDpr;
    explodeSite(cl.x, cl.y);
    spawnEvent();
    const rect = cv.getBoundingClientRect();
    const lx = (cl.x - rect.left) * (W / Math.max(1, rect.width));
    const ly = (cl.y - rect.top) * (H / Math.max(1, rect.height));
    for (const p of parts) {
      const a = Math.atan2(p.y - ly, p.x - lx) + (Math.random() - 0.5) * 0.5;
      const spd = (14 + Math.random() * 30) * dpr;
      p.vx = Math.cos(a) * spd;
      p.vy = Math.sin(a) * spd;
    }
  };

  // ---- Rendu de l'anneau et des faisceaux ----------------------------------------------------
  const DETECTORS = [["ATLAS", -Math.PI / 2], ["ALICE", 0], [
    "CMS",
    Math.PI / 2,
  ], ["LHCb", Math.PI]];

  const drawBeam = (R, cx, cy, head, dir, tailLen, core, outer, alpha) => {
    const nSeg = 9;
    for (let i = 0; i < nSeg; i++) {
      const f0 = i / nSeg, f1 = (i + 1) / nSeg;
      const a0 = head - dir * tailLen * f0, a1 = head - dir * tailLen * f1;
      const k = Math.pow(1 - f0, 1.7) * alpha;
      fx.beginPath();
      fx.arc(cx, cy, R, Math.min(a0, a1), Math.max(a0, a1));
      if (i < 5) {
        fx.strokeStyle = rgba([110, 200, 255], k * 0.16);
        fx.lineWidth = (9 + 7 * (1 - f0)) * fxDpr; // halo Cherenkov
        fx.stroke();
      }
      fx.strokeStyle = rgba(outer, k * 0.85);
      fx.lineWidth = (2.6 + 2.4 * (1 - f0)) * fxDpr;
      fx.stroke();
      fx.strokeStyle = rgba(core, k);
      fx.lineWidth = (1 + 1.1 * (1 - f0)) * fxDpr;
      fx.stroke();
    }
    const hx = cx + Math.cos(head) * R, hy = cy + Math.sin(head) * R;
    const gr = (16 + alpha * 14) * fxDpr;
    const g = fx.createRadialGradient(hx, hy, 0, hx, hy, gr);
    g.addColorStop(0, rgba([255, 255, 255], 0.95 * alpha));
    g.addColorStop(0.2, rgba(core, 0.75 * alpha));
    g.addColorStop(0.55, rgba(outer, 0.28 * alpha));
    g.addColorStop(1, rgba(outer, 0));
    fx.fillStyle = g;
    fx.beginPath();
    fx.arc(hx, hy, gr, 0, Math.PI * 2);
    fx.fill();
  };

  const drawRing = (dtSec, fade, shrink) => {
    const cx = cl.x * fxDpr, cy = cl.y * fxDpr;
    const R = Math.max(2, cl.r * fxDpr);
    const maxR = Math.hypot(window.innerWidth, window.innerHeight) * 0.3 *
      fxDpr;
    const u = clamp01(R / maxR);
    const appear = clamp01(cl.r / 70) * fade;
    cl.energy = 0.45 + 13.15 * Math.pow(u, 1.6);
    cl.omega = 1.7 + 16 * Math.pow(u, 1.5) + (shrink ? 10 : 0);
    cl.ang += cl.omega * dtSec;

    fx.save();
    fx.globalCompositeOperation = "lighter";

    // Champ intérieur
    const ig = fx.createRadialGradient(cx, cy, 0, cx, cy, R);
    ig.addColorStop(0, rgba(CYAN, 0.015 + 0.05 * u * appear));
    ig.addColorStop(0.75, rgba(PRUNE, 0.02 * appear));
    ig.addColorStop(1, rgba(CORAL, 0.05 * appear));
    fx.fillStyle = ig;
    fx.beginPath();
    fx.arc(cx, cy, R, 0, Math.PI * 2);
    fx.fill();

    // Tuyau de faisceau (double coque)
    const shell = (4 + R * 0.012 / fxDpr) * fxDpr;
    fx.lineWidth = 1 * fxDpr;
    fx.strokeStyle = rgba([233, 233, 228], (0.14 + 0.22 * u) * appear);
    for (const dr of [-shell, shell]) {
      fx.beginPath();
      fx.arc(cx, cy, Math.max(0.5, R + dr), 0, Math.PI * 2);
      fx.stroke();
    }
    fx.strokeStyle = rgba(CYAN, 0.1 * appear);
    fx.lineWidth = 6 * fxDpr;
    fx.beginPath();
    fx.arc(cx, cy, R, 0, Math.PI * 2);
    fx.stroke();

    // Aimants dipolaires : s'allument au passage des paquets
    const heads = [
      cl.ang - Math.PI / 2,
      cl.ang - Math.PI / 2 + Math.PI,
      -cl.ang - Math.PI / 2,
      -cl.ang - Math.PI / 2 + Math.PI,
    ];
    const nMag = 72;
    const rin = Math.max(0.5, R - shell * 1.9), rout = R + shell * 1.9;
    fx.lineWidth = 1.4 * fxDpr;
    fx.beginPath();
    for (let i = 0; i < nMag; i++) {
      const a = (i / nMag) * Math.PI * 2;
      fx.moveTo(cx + Math.cos(a) * rin, cy + Math.sin(a) * rin);
      fx.lineTo(cx + Math.cos(a) * rout, cy + Math.sin(a) * rout);
    }
    fx.strokeStyle = rgba([233, 233, 228], 0.17 * appear);
    fx.stroke();
    for (let i = 0; i < nMag; i++) {
      const a = (i / nMag) * Math.PI * 2;
      let lit = 0, tint = 0.5;
      for (let h = 0; h < 4; h++) {
        let d = Math.abs(
          ((a - heads[h]) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) -
            Math.PI,
        );
        d = Math.PI - d;
        const w = Math.exp(-(d * d) / (2 * 0.11 * 0.11));
        if (w > lit) {
          lit = w;
          tint = h < 2 ? 1 : 0;
        }
      }
      if (lit < 0.12) continue;
      fx.strokeStyle = rgba(tint ? CYAN : CORAL, lit * 0.95 * appear);
      fx.lineWidth = 2.6 * fxDpr;
      fx.beginPath();
      fx.moveTo(
        cx + Math.cos(a) * (rin - 2 * fxDpr),
        cy + Math.sin(a) * (rin - 2 * fxDpr),
      );
      fx.lineTo(
        cx + Math.cos(a) * (rout + 2 * fxDpr),
        cy + Math.sin(a) * (rout + 2 * fxDpr),
      );
      fx.stroke();
    }

    // Faisceaux contre-rotatifs
    const tail = Math.min(2.3, 0.45 + cl.omega * 0.085);
    drawBeam(R, cx, cy, heads[0], 1, tail, [190, 236, 255], CYAN, appear);
    drawBeam(R, cx, cy, heads[1], 1, tail, [190, 236, 255], CYAN, appear);
    drawBeam(R, cx, cy, heads[2], -1, tail, [255, 206, 176], CORAL, appear);
    drawBeam(R, cx, cy, heads[3], -1, tail, [255, 206, 176], CORAL, appear);

    // Stations de détecteurs
    if (cl.r > 80) {
      fx.font = "600 " + (9.5 * fxDpr).toFixed(1) +
        'px "JetBrains Mono", ui-monospace, monospace';
      fx.textAlign = "center";
      fx.textBaseline = "middle";
      for (const [name, a] of DETECTORS) {
        const sx = cx + Math.cos(a) * R, sy = cy + Math.sin(a) * R;
        const s = (6 + R * 0.01 / fxDpr) * fxDpr;
        fx.save();
        fx.translate(sx, sy);
        fx.rotate(a + Math.PI / 2);
        fx.fillStyle = rgba([10, 10, 12], 0.82 * appear);
        fx.strokeStyle = rgba([233, 233, 228], 0.7 * appear);
        fx.lineWidth = 1.2 * fxDpr;
        fx.beginPath();
        fx.rect(-s * 1.7, -s * 0.8, s * 3.4, s * 1.6);
        fx.fill();
        fx.stroke();
        fx.restore();
        fx.fillStyle = rgba([233, 233, 228], 0.62 * appear);
        fx.fillText(
          name,
          sx + Math.cos(a) * (s * 2.8 + 8 * fxDpr),
          sy + Math.sin(a) * (s * 2.8 + 8 * fxDpr),
        );
      }
    }

    // Vertex d'interaction au centre : s'intensifie avec l'énergie
    const vr = (4 + 22 * Math.pow(u, 2)) * fxDpr;
    const vg = fx.createRadialGradient(cx, cy, 0, cx, cy, vr * 2.4);
    vg.addColorStop(
      0,
      rgba([255, 255, 255], 0.55 * u * appear + 0.15 * appear),
    );
    vg.addColorStop(0.4, rgba(CYAN, 0.2 * u * appear));
    vg.addColorStop(1, rgba(CORAL, 0));
    fx.fillStyle = vg;
    fx.beginPath();
    fx.arc(cx, cy, vr * 2.4, 0, Math.PI * 2);
    fx.fill();
    fx.strokeStyle = rgba([233, 233, 228], 0.5 * appear);
    fx.lineWidth = 1 * fxDpr;
    fx.beginPath();
    fx.moveTo(cx - 7 * fxDpr, cy);
    fx.lineTo(cx + 7 * fxDpr, cy);
    fx.moveTo(cx, cy - 7 * fxDpr);
    fx.lineTo(cx, cy + 7 * fxDpr);
    fx.stroke();
    fx.restore();

    // Télémétrie
    if (cl.r > 90 && !shrink) {
      const ty = Math.max(78 * fxDpr, cy - R - 62 * fxDpr);
      fx.save();
      fx.font = "500 " + (10.5 * fxDpr).toFixed(1) +
        'px "JetBrains Mono", ui-monospace, monospace';
      fx.textAlign = "center";
      fx.textBaseline = "alphabetic";
      if ("letterSpacing" in fx) fx.letterSpacing = (1.6 * fxDpr) + "px";
      fx.fillStyle = rgba([233, 233, 228], 0.86 * appear);
      fx.fillText("√s = " + cl.energy.toFixed(2) + " TeV", cx, ty);
      fx.fillStyle = rgba([233, 233, 228], 0.46 * appear);
      const hot = u > 0.8 && Math.floor(t * 5) % 2 === 0;
      fx.fillText(
        hot ? "COLLISION IMMINENTE — CLIQUEZ" : "FAISCEAUX CONTRE-ROTATIFS · " +
          (0.9 + 0.0999 * clamp01(u * 1.2)).toFixed(4) + " c",
        cx,
        ty + 16 * fxDpr,
      );
      fx.restore();
    }
  };

  // ---- Rendu de l'événement de collision ----------------------------------------------------
  const drawEvent = (dtSec, tau, fadeAll) => {
    const cx = cl.x * fxDpr, cy = cl.y * fxDpr;
    const maxDim = Math.hypot(fxW, fxH);
    const fadeOut = 1 - smooth(1.85, 2.6, tau);
    const A = fadeAll * (cl.phase === "collision" ? fadeOut : 1);

    fx.save();
    fx.globalCompositeOperation = "lighter";

    // Détecteur : coques concentriques + calorimètre segmenté
    const dA = smooth(0, 0.5, tau) * A;
    fx.lineWidth = 1 * fxDpr;
    for (const k of [0.1, 0.17, 0.26, 0.36]) {
      fx.strokeStyle = rgba([233, 233, 228], 0.075 * dA);
      fx.beginPath();
      fx.arc(
        cx,
        cy,
        k * Math.min(fxW, fxH) * (0.9 + 0.1 * smooth(0, 0.8, tau)),
        0,
        Math.PI * 2,
      );
      fx.stroke();
    }
    fx.save();
    fx.setLineDash([3 * fxDpr, 9 * fxDpr]);
    fx.lineDashOffset = -tau * 24 * fxDpr;
    fx.strokeStyle = rgba(CYAN, 0.2 * dA);
    fx.beginPath();
    fx.arc(cx, cy, towers.calR || 200, 0, Math.PI * 2);
    fx.stroke();
    fx.restore();

    // Tours d'énergie
    for (const tw of towers) {
      const k = smooth(tw.at, tw.at + 0.45, tau);
      if (k <= 0) continue;
      const r0 = (towers.calR || 200) + 4 * fxDpr;
      fx.strokeStyle = rgba(tw.col, 0.85 * k * A);
      fx.lineWidth = 3 * fxDpr;
      fx.beginPath();
      fx.moveTo(cx + Math.cos(tw.a) * r0, cy + Math.sin(tw.a) * r0);
      fx.lineTo(
        cx + Math.cos(tw.a) * (r0 + tw.len * k),
        cy + Math.sin(tw.a) * (r0 + tw.len * k),
      );
      fx.stroke();
    }

    // Traces
    for (const tr of tracks) {
      const lt = (tau - tr.delay) / tr.dur;
      if (lt <= 0) continue;
      const fr = 1 - Math.pow(1 - clamp01(lt), 2);
      const head = Math.max(1, Math.floor((tr.n - 1) * fr));
      const done = lt >= 1;
      const a = A * (tr.kind === "n" ? 0.55 : 1);
      fx.beginPath();
      fx.moveTo(tr.xs[0], tr.ys[0]);
      for (let i = 1; i <= head; i++) fx.lineTo(tr.xs[i], tr.ys[i]);
      if (tr.kind === "n") fx.setLineDash([5 * fxDpr, 6 * fxDpr]);
      fx.strokeStyle = rgba(tr.col, 0.14 * a);
      fx.lineWidth = 6 * fxDpr;
      fx.stroke();
      fx.strokeStyle = rgba(tr.col, (done ? 0.58 : 0.7) * a);
      fx.lineWidth = (tr.kind === "e" ? 1.1 : 1.5) * fxDpr;
      fx.stroke();
      if (tr.kind === "n") fx.setLineDash([]);
      if (!done) {
        const s0 = Math.max(0, head - 38);
        fx.beginPath();
        fx.moveTo(tr.xs[s0], tr.ys[s0]);
        for (let i = s0 + 1; i <= head; i++) fx.lineTo(tr.xs[i], tr.ys[i]);
        fx.strokeStyle = rgba([255, 250, 244], 0.8 * a);
        fx.lineWidth = 1.7 * fxDpr;
        fx.stroke();
        const hx = tr.xs[head], hy = tr.ys[head], gr = 11 * fxDpr;
        const g = fx.createRadialGradient(hx, hy, 0, hx, hy, gr);
        g.addColorStop(0, rgba([255, 255, 255], 0.9 * a));
        g.addColorStop(0.35, rgba(tr.col, 0.5 * a));
        g.addColorStop(1, rgba(tr.col, 0));
        fx.fillStyle = g;
        fx.beginPath();
        fx.arc(hx, hy, gr, 0, Math.PI * 2);
        fx.fill();
      }
    }

    // Anneaux Cherenkov
    for (const c of cherenkov) {
      const age = tau - c.at;
      if (age < 0 || age > 0.7) continue;
      const k = age / 0.7;
      fx.strokeStyle = rgba(c.col, (1 - k) * 0.8 * A);
      fx.lineWidth = (1.6 - k) * fxDpr;
      fx.beginPath();
      fx.arc(c.x, c.y, c.r * (0.25 + k), 0, Math.PI * 2);
      fx.stroke();
    }

    // Étincelles
    for (const s of sparks) {
      const age = tau;
      if (age > s.life) continue;
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      s.vx *= Math.pow(0.12, dtSec);
      s.vy *= Math.pow(0.12, dtSec);
      const k = 1 - age / s.life;
      fx.strokeStyle = rgba(s.col, k * 0.95 * A);
      fx.lineWidth = s.size;
      fx.beginPath();
      fx.moveTo(s.x, s.y);
      fx.lineTo(s.x - s.vx * 0.035, s.y - s.vy * 0.035);
      fx.stroke();
    }
    fx.restore();

    // Légende de l'événement
    if (cl.phase === "collision" && tau > 0.3) {
      fx.save();
      fx.font = "500 " + (10 * fxDpr).toFixed(1) +
        'px "JetBrains Mono", ui-monospace, monospace';
      fx.textAlign = "left";
      fx.textBaseline = "alphabetic";
      if ("letterSpacing" in fx) fx.letterSpacing = (1.5 * fxDpr) + "px";
      const lx = Math.min(
        fxW - 280 * fxDpr,
        Math.max(20 * fxDpr, cx + 26 * fxDpr),
      );
      const ly = Math.min(
        fxH - 60 * fxDpr,
        Math.max(100 * fxDpr, cy - 30 * fxDpr),
      );
      fx.fillStyle = rgba([233, 233, 228], 0.8 * A * smooth(0.3, 0.7, tau));
      fx.fillText("ÉVÉNEMENT #" + eventNo + " · √s = 13.60 TeV", lx, ly);
      fx.fillStyle = rgba([233, 233, 228], 0.46 * A * smooth(0.3, 0.7, tau));
      fx.fillText(tracks.length + " TRACES RECONSTRUITES", lx, ly + 15 * fxDpr);
      fx.restore();
    }
    void maxDim;
  };

  const drawOverlay = (dtSec) => {
    fx.clearRect(0, 0, fxW, fxH);
    if (cl.phase === "idle") return;

    const cx = cl.x * fxDpr, cy = cl.y * fxDpr;
    const maxR = Math.hypot(window.innerWidth, window.innerHeight) * 0.3;

    if (cl.phase === "growing") {
      cl.targetR += (24 + cl.r * 0.22) * dtSec;
      cl.r += (cl.targetR - cl.r) * Math.min(1, dtSec * 4.5);
      if (cl.r >= maxR) {
        triggerFocus();
      } else {
        drawRing(dtSec, 1, false);
        return;
      }
    }

    if (cl.phase === "focus") {
      cl.phaseT += dtSec;
      const k = clamp01(cl.phaseT / 0.3);
      cl.r = Math.max(2, cl.focusR0 * (1 - k * k));
      drawRing(dtSec, 1, true);
      // Les faisceaux convergent : éclat blanc croissant au vertex
      const gr = (20 + 120 * k * k) * fxDpr;
      const g = fx.createRadialGradient(cx, cy, 0, cx, cy, gr);
      g.addColorStop(0, rgba([255, 255, 255], 0.95 * k));
      g.addColorStop(0.5, rgba(CYAN, 0.4 * k));
      g.addColorStop(1, rgba(CORAL, 0));
      fx.save();
      fx.globalCompositeOperation = "lighter";
      fx.fillStyle = g;
      fx.beginPath();
      fx.arc(cx, cy, gr, 0, Math.PI * 2);
      fx.fill();
      fx.restore();
      if (cl.phaseT >= 0.3) triggerCollision();
      return;
    }

    // Phases "collision" -> "reassemble"
    cl.phaseT += dtSec;
    let tau;
    if (cl.phase === "collision") {
      tau = cl.phaseT;
      if (cl.phaseT >= 2.6) {
        cl.phase = "reassemble";
        cl.phaseT = 0;
        reassembleSite();
      }
    } else {
      tau = 2.6 + cl.phaseT;
    }

    const fadeUniverse = cl.phase === "reassemble"
      ? Math.max(0, 1 - cl.phaseT / 1.55)
      : Math.min(1, cl.phaseT * 2.4);

    if (cl.phase === "reassemble" && cl.phaseT >= 1.6) {
      cl.phase = "idle";
      cl.r = 0;
      cl.targetR = 0;
      tracks = [];
      sparks = [];
      cherenkov = [];
      towers = [];
      clearSiteInline();
      return;
    }

    const spaceBgA = cl.phase === "collision"
      ? Math.min(0.84, cl.phaseT * 1.4)
      : 0.84 * fadeUniverse;
    fx.fillStyle = "rgba(5, 6, 11, " + spaceBgA.toFixed(3) + ")";
    fx.fillRect(0, 0, fxW, fxH);

    if (cl.phase === "collision" && cl.flash > 0.005) {
      cl.flash = Math.max(0, cl.flash - dtSec * 1.65);
      cl.shockR += Math.max(fxW, fxH) * 0.95 * dtSec;
      const flashR = (1 - cl.flash * 0.4) * Math.hypot(fxW, fxH) * 0.5;
      const fg = fx.createRadialGradient(cx, cy, 0, cx, cy, flashR);
      fg.addColorStop(
        0,
        "rgba(255, 252, 246, " + (cl.flash * 0.96).toFixed(3) + ")",
      );
      fg.addColorStop(
        0.2,
        "rgba(120, 212, 255, " + (cl.flash * 0.5).toFixed(3) + ")",
      );
      fg.addColorStop(
        0.5,
        "rgba(216, 65, 34, " + (cl.flash * 0.3).toFixed(3) + ")",
      );
      fg.addColorStop(1, "rgba(0,0,0,0)");
      fx.fillStyle = fg;
      fx.fillRect(0, 0, fxW, fxH);
      for (const [m, col] of [[1, "255, 232, 212"], [0.72, "120, 212, 255"]]) {
        fx.strokeStyle = "rgba(" + col + ", " + (cl.flash * 0.7).toFixed(3) +
          ")";
        fx.lineWidth = (1.5 + cl.flash * 5) * fxDpr;
        fx.beginPath();
        fx.arc(cx, cy, cl.shockR * m, 0, Math.PI * 2);
        fx.stroke();
      }
    }

    drawEvent(dtSec, tau, cl.phase === "reassemble" ? fadeUniverse : 1);
  };

  // ---- Boucle principale ---------------------------------------------------------------------
  const step = (now = performance.now()) => {
    raf = requestAnimationFrame(step);
    const dtSec = lastNow
      ? Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000))
      : 0.016;
    lastNow = now;
    t += dtSec;

    drawOverlay(dtSec);

    ctx.clearRect(0, 0, W, H);
    const R = 115 * dpr, R2 = R * R;

    let rLx = 0, rLy = 0, rLr = 0, rInf = 0;
    const pulling = (cl.phase === "growing" || cl.phase === "focus") &&
      cl.r > 1;
    if (pulling) {
      const rect = cv.getBoundingClientRect();
      const sx = W / Math.max(1, rect.width);
      const sy = H / Math.max(1, rect.height);
      rLx = (cl.x - rect.left) * sx;
      rLy = (cl.y - rect.top) * sy;
      rLr = cl.r * sx;
      rInf = Math.max(rLr * 1.3, 420 * dpr);
      void sy;
    }

    for (const p of parts) {
      const returnK = cl.phase === "collision"
        ? 0.0015
        : (pulling ? 0.004 : 0.036);
      p.vx += (p.hx - p.x) * returnK + Math.sin(t * 1.6 + p.ph) * 0.05 * dpr;
      p.vy += (p.hy - p.y) * returnK +
        Math.cos(t * 1.2 + p.ph * 1.7) * 0.045 * dpr;

      if (pulling) {
        const dx = p.x - rLx;
        const dy = p.y - rLy;
        const d = Math.hypot(dx, dy) || 1;
        const delta = d - rLr;
        const nx = dx / d;
        const ny = dy / d;
        const near = 1 - Math.min(1, Math.abs(delta) / rInf);
        // Rappel vers l'anneau + accélération tangentielle dans le sens du faisceau
        const radial = (delta > 0 ? -1 : 1) * (0.35 + near * near * 3.4) * dpr;
        const tang = (0.5 + near * (0.9 + cl.omega * 0.14)) * dpr;
        p.vx += nx * radial - ny * tang;
        p.vy += ny * radial + nx * tang;
        if (Math.abs(delta) < 34 * dpr) {
          const vr = p.vx * nx + p.vy * ny;
          p.vx -= nx * vr * 0.45;
          p.vy -= ny * vr * 0.45;
        }
      } else if (cl.phase === "idle") {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / R) * 3.6 * dpr;
          p.vx += dx / d * f;
          p.vy += dy / d * f;
        }
      }

      const damp = cl.phase === "collision" ? 0.96 : 0.865;
      p.vx *= damp;
      p.vy *= damp;
      p.x += p.vx;
      p.y += p.vy;
      ctx.drawImage(p.s, p.x - p.s.width / 2, p.y - p.s.height / 2);
    }
  };

  const toLocal = (e) => {
    const r = cv.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * (W / r.width);
    mouse.y = (e.clientY - r.top) * (H / r.height);
  };
  const onMove = (e) => toLocal(e);
  const onLeave = () => {
    mouse.x = -1e5;
    mouse.y = -1e5;
  };

  const onWrapDown = (e) => {
    if (reduced) return;
    toLocal(e);
    if (cl.phase === "idle") {
      e.stopPropagation();
      cl.active = true;
      cl.phase = "growing";
      cl.x = e.clientX;
      cl.y = e.clientY;
      cl.r = 12;
      cl.targetR = 42;
      cl.phaseT = 0;
      cl.flash = 0;
      cl.ang = 0;
    } else if (cl.phase === "growing") {
      e.stopPropagation();
      triggerFocus();
    }
  };

  const onWindowDown = (e) => {
    if (reduced || cl.phase !== "growing") return;
    if (e.target && e.target.closest && e.target.closest("a, button")) return;
    triggerFocus();
  };

  const onKey = (e) => {
    if (e.key === "Escape" && cl.phase === "growing") triggerFocus();
  };

  wrap.addEventListener("pointermove", onMove);
  wrap.addEventListener("pointerleave", onLeave);
  wrap.addEventListener("pointerdown", onWrapDown);
  window.addEventListener("pointerdown", onWindowDown);
  window.addEventListener("keydown", onKey);
  window.addEventListener("resize", resizeFx);

  const onVis = () => {
    if (reduced) return;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
      lastNow = 0;
    } else if (!raf) {
      lastNow = 0;
      raf = requestAnimationFrame(step);
    }
  };
  document.addEventListener("visibilitychange", onVis);
  const ro = new ResizeObserver(() => {
    clearTimeout(roT);
    roT = setTimeout(build, 140);
  });
  ro.observe(wrap);
  build();
  if (!reduced) raf = requestAnimationFrame(step);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(roT);
    ro.disconnect();
    clearSiteInline();
    fxCanvas.remove();
    window.__collider = null;
    document.removeEventListener("visibilitychange", onVis);
    window.removeEventListener("pointerdown", onWindowDown);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", resizeFx);
    wrap.removeEventListener("pointermove", onMove);
    wrap.removeEventListener("pointerleave", onLeave);
    wrap.removeEventListener("pointerdown", onWrapDown);
  };
}
