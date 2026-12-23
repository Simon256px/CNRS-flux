// deno-lint-ignore-file -- script navigateur (window, DOM)
// Fond animé « champ scientifique » pour CNRS // FLUX — instrument de laboratoire sur #0A0A0C :
// ondes harmoniques ultra-fines, lignes de champ dipolaires, repères de coordonnées de précision,
// et rares impulsions (cyan #38BDF8, bleu ardoise, pics corail #D84122) qui voyagent le long des lignes.
// Net, sans flou, delta-time, haute résolution. Réagit au collisionneur (window.__collider) du 1er clic.
export function createFlowField(canvas, opts = {}) {
  const o = Object.assign({ speed: 1, opacity: 0.9, density: 1 }, opts);
  const ctx = canvas.getContext("2d", { alpha: false });
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const CYAN = [56, 189, 248];
  const SLATE = [112, 142, 196];
  const CORAL = [216, 65, 34];
  const INK = [233, 233, 228];
  const rgba = (c, a) =>
    "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a.toFixed(3) + ")";
  const TAU = Math.PI * 2;
  const rnd = Math.random;

  let W = 0, H = 0, dpr = 1, raf = 0, lastNow = 0, t = 20.0, dead = false;
  let waves = [], dipoles = [], pulses = [], statics = null;
  const sprites = {};
  const col = { env: 0, x: 0, y: 0, r: 0 };

  // ---- Sprites lumineux (pré-rendus, rendu net) ---------------------------------------------
  function glow(c) {
    const key = c.join();
    if (sprites[key]) return sprites[key];
    const d = Math.ceil(30 * dpr);
    const s = document.createElement("canvas");
    s.width = s.height = d;
    const g = s.getContext("2d");
    const gr = g.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    gr.addColorStop(0, rgba([255, 255, 255], 0.95));
    gr.addColorStop(0.14, rgba(c, 0.85));
    gr.addColorStop(0.4, rgba(c, 0.2));
    gr.addColorStop(1, rgba(c, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, d, d);
    return (sprites[key] = s);
  }

  // ---- Couche statique : repères de coordonnées ---------------------------------------------
  function buildStatics() {
    const s = document.createElement("canvas");
    s.width = W;
    s.height = H;
    const g = s.getContext("2d");
    g.fillStyle = "#0A0A0C";
    g.fillRect(0, 0, W, H);
    const lw = Math.max(1, Math.round(dpr * 0.9));
    g.lineWidth = lw;
    const step = 96 * dpr;
    // Croix de repère (grille de précision)
    g.strokeStyle = rgba(INK, 0.075);
    g.beginPath();
    const c = 3.5 * dpr;
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        g.moveTo(Math.round(x) - c, Math.round(y) + 0.5);
        g.lineTo(Math.round(x) + c, Math.round(y) + 0.5);
        g.moveTo(Math.round(x) + 0.5, Math.round(y) - c);
        g.lineTo(Math.round(x) + 0.5, Math.round(y) + c);
      }
    }
    g.stroke();
    // Règles graduées (zone visible : canvas à 110 % centré)
    const x0 = Math.round(W * (0.05 / 1.1) + 18 * dpr);
    const y1 = Math.round(H - H * (0.05 / 1.1) - 18 * dpr);
    g.strokeStyle = rgba(INK, 0.16);
    g.fillStyle = rgba(INK, 0.3);
    g.font = "500 " + (8.5 * dpr).toFixed(1) +
      'px "JetBrains Mono", ui-monospace, monospace';
    g.textBaseline = "middle";
    g.beginPath();
    for (let y = 0; y < H; y += 12 * dpr) {
      const major = Math.round(y / dpr) % 96 === 0;
      const yy = Math.round(y) + 0.5;
      g.moveTo(x0, yy);
      g.lineTo(x0 + (major ? 10 : 5) * dpr, yy);
    }
    for (let x = 0; x < W; x += 12 * dpr) {
      const major = Math.round(x / dpr) % 96 === 0;
      const xx = Math.round(x) + 0.5;
      g.moveTo(xx, y1);
      g.lineTo(xx, y1 - (major ? 10 : 5) * dpr);
    }
    g.stroke();
    g.textAlign = "left";
    for (let y = 96 * dpr; y < H; y += 96 * dpr) {
      g.fillText(
        String(Math.round(y / dpr)).padStart(4, "0"),
        x0 + 15 * dpr,
        Math.round(y),
      );
    }
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    for (let x = 96 * dpr; x < W; x += 96 * dpr) {
      g.fillText(
        String(Math.round(x / dpr)).padStart(4, "0"),
        Math.round(x),
        y1 - 15 * dpr,
      );
    }
    // Marques de registre aux coins
    const m = 18 * dpr,
      mx = W * (0.05 / 1.1) + 44 * dpr,
      my = H * (0.05 / 1.1) + 78 * dpr;
    g.strokeStyle = rgba(INK, 0.2);
    g.beginPath();
    for (
      const [cx, cy, sx, sy] of [[mx, my, 1, 1], [W - mx, my, -1, 1], [
        mx,
        H - my,
        1,
        -1,
      ], [W - mx, H - my, -1, -1]]
    ) {
      g.moveTo(Math.round(cx) + 0.5, Math.round(cy) + sy * m);
      g.lineTo(Math.round(cx) + 0.5, Math.round(cy) + 0.5);
      g.lineTo(Math.round(cx) + sx * m, Math.round(cy) + 0.5);
    }
    g.stroke();
    statics = s;
  }

  // ---- Modèle : ondes harmoniques -----------------------------------------------------------
  function initWaves() {
    waves = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      waves.push({
        y0: H * (0.08 + (0.84 * i) / (n - 1)) + (rnd() - 0.5) * H * 0.03,
        amp: (10 + rnd() * 26) * dpr,
        k: [0.9 + rnd() * 1.6, 2.4 + rnd() * 2.4, 5.5 + rnd() * 4],
        ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU],
        w: [
          (rnd() < 0.5 ? -1 : 1) * (0.06 + rnd() * 0.12),
          (rnd() < 0.5 ? -1 : 1) * (0.1 + rnd() * 0.18),
          (rnd() < 0.5 ? -1 : 1) * (0.2 + rnd() * 0.3),
        ],
        mod: rnd() * TAU,
        col: i % 3 === 1 ? CYAN : SLATE,
        a: i % 3 === 1 ? 0.34 : 0.26,
        spike: null,
        nextSpike: 3 + rnd() * 9,
      });
    }
  }

  function waveY(wv, x, tt) {
    const u = x / W;
    const am = wv.amp * (0.62 + 0.38 * Math.sin(tt * 0.11 + wv.mod));
    const env = 0.55 + 0.45 * Math.sin(Math.PI * u);
    let y = wv.y0 + am * env * (
          Math.sin(TAU * wv.k[0] * u + wv.ph[0] + wv.w[0] * tt) +
          0.45 * Math.sin(TAU * wv.k[1] * u + wv.ph[1] + wv.w[1] * tt) +
          0.18 * Math.sin(TAU * wv.k[2] * u + wv.ph[2] + wv.w[2] * tt)
        );
    const sp = wv.spike;
    if (sp) {
      const dx = (x - sp.x) / sp.wd;
      y -= sp.amp * Math.exp(-dx * dx) * Math.sin(dx * 2.2 + 0.4) * sp.env;
    }
    if (col.env > 0.01) {
      const d = Math.hypot(x - col.x, y - col.y);
      const dl = d - col.r;
      const wd = Math.max(46 * dpr, col.r * 0.12);
      y += 20 * dpr * col.env * Math.exp(-(dl * dl) / (2 * wd * wd)) *
        Math.sin(d * 0.045 - tt * 7);
    }
    return y;
  }

  // ---- Modèle : dipôles --------------------------------------------------------------------
  function initDipoles() {
    const S = Math.min(W, H);
    dipoles = [
      {
        bx: 0.22,
        by: 0.5,
        s: 0.3,
        a0: 0.5,
        wa: 0.018,
        fx: 0.03,
        fy: 0.024,
        ph: 0.4,
      },
      {
        bx: 0.8,
        by: 0.3,
        s: 0.26,
        a0: 2.2,
        wa: -0.014,
        fx: 0.026,
        fy: 0.034,
        ph: 2.1,
      },
      {
        bx: 0.62,
        by: 0.82,
        s: 0.24,
        a0: 4.1,
        wa: 0.012,
        fx: 0.022,
        fy: 0.03,
        ph: 4.0,
      },
    ].map((d) => ({
      ...d,
      S: d.s * S,
      x: 0,
      y: 0,
      ang: 0,
      L: [0.34, 0.52, 0.76, 1.04, 1.38, 1.8],
    }));
  }

  function updateDipoles() {
    for (const d of dipoles) {
      d.x = (d.bx + 0.04 * Math.sin(t * d.fx * 6 + d.ph)) * W;
      d.y = (d.by + 0.035 * Math.cos(t * d.fy * 6 + d.ph * 1.3)) * H;
      d.ang = d.a0 + d.wa * t;
    }
  }

  // Point d'une ligne de champ : r = L sin²θ, lobe ±1
  function dipolePt(d, L, theta, lobe, out) {
    const r = d.S * L * Math.sin(theta) * Math.sin(theta);
    const px = lobe * r * Math.sin(theta);
    const py = r * Math.cos(theta);
    const c = Math.cos(d.ang), s = Math.sin(d.ang);
    out.x = d.x + px * c - py * s;
    out.y = d.y + px * s + py * c;
    return out;
  }

  // ---- Impulsions ---------------------------------------------------------------------------
  function pickColor() {
    const r = rnd();
    return r < 0.7 ? CYAN : r < 0.92 ? SLATE : CORAL;
  }

  function spawnPulse(p, kind) {
    p.kind = kind;
    p.col = pickColor();
    p.life = 0;
    if (kind === "dip") {
      p.d = (rnd() * dipoles.length) | 0;
      p.li = (rnd() * 6) | 0;
      p.lobe = rnd() < 0.5 ? -1 : 1;
      p.th = rnd() < 0.5 ? 0.14 : Math.PI - 0.14;
      p.dir = p.th < 1 ? 1 : -1;
      p.v = 0.32 + rnd() * 0.4;
    } else {
      p.w = (rnd() * waves.length) | 0;
      p.dir = rnd() < 0.5 ? 1 : -1;
      p.x = p.dir > 0 ? -20 : W + 20;
      p.v = (70 + rnd() * 120) * dpr;
    }
    return p;
  }

  function initPulses() {
    pulses = [];
    const nd = Math.round(8 * o.density), nw = Math.round(6 * o.density);
    for (let i = 0; i < nd; i++) {
      const p = spawnPulse({}, "dip");
      p.th = 0.2 + rnd() * (Math.PI - 0.4);
      pulses.push(p);
    }
    for (let i = 0; i < nw; i++) {
      const p = spawnPulse({}, "wave");
      p.x = rnd() * W;
      pulses.push(p);
    }
  }

  const tmp = { x: 0, y: 0 };
  function pulsePos(p, back, out) {
    if (p.kind === "dip") {
      const th = Math.min(
        Math.PI - 0.12,
        Math.max(0.12, p.th - p.dir * back * 0.012),
      );
      return dipolePt(dipoles[p.d], dipoles[p.d].L[p.li], th, p.lobe, out);
    }
    out.x = p.x - p.dir * back * 3.2 * dpr;
    out.y = waveY(waves[p.w], out.x, t);
    return out;
  }

  function drawPulses(dtSec) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const lw = Math.max(1, dpr * 0.9);
    for (const p of pulses) {
      // Avance
      let boost = 1;
      pulsePos(p, 0, tmp);
      if (col.env > 0.01) {
        const dl = Math.hypot(tmp.x - col.x, tmp.y - col.y) - col.r;
        const wd = Math.max(60 * dpr, col.r * 0.14);
        boost = 1 + col.env * 1.6 * Math.exp(-(dl * dl) / (2 * wd * wd));
      }
      p.life += dtSec;
      if (p.kind === "dip") {
        p.th += p.dir * p.v * dtSec * o.speed * boost;
        if (p.th > Math.PI - 0.12 || p.th < 0.12) {
          spawnPulse(p, "dip");
          continue;
        }
      } else {
        p.x += p.dir * p.v * dtSec * o.speed * boost;
        if (p.x < -30 || p.x > W + 30) {
          spawnPulse(p, "wave");
          continue;
        }
      }
      const fadeIn = Math.min(1, p.life * 1.4);
      const coral = p.col === CORAL;
      const a = (coral ? 0.95 : 0.7) * fadeIn;
      // Queue (segments décroissants)
      let px = 0, py = 0;
      pulsePos(p, 0, tmp);
      px = tmp.x;
      py = tmp.y;
      const tailN = coral ? 12 : 9;
      for (let k = 1; k <= tailN; k++) {
        pulsePos(p, k, tmp);
        const f = 1 - k / (tailN + 1);
        ctx.strokeStyle = rgba(p.col, a * f * f * 0.9);
        ctx.lineWidth = lw * (coral ? 1.7 : 1.3) * (0.5 + f * 0.7);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(tmp.x, tmp.y);
        ctx.stroke();
        px = tmp.x;
        py = tmp.y;
      }
      // Tête lumineuse
      pulsePos(p, 0, tmp);
      const sp = glow(p.col);
      const sz = sp.width * (coral ? 0.85 : 0.55) * (0.9 + 0.1 * boost);
      ctx.globalAlpha = Math.min(
        1,
        a * (coral ? 1 : 0.85) * (0.8 + 0.2 * boost),
      );
      ctx.drawImage(sp, tmp.x - sz / 2, tmp.y - sz / 2, sz, sz);
      ctx.globalAlpha = 1;
      if (coral) {
        // Éclat de pic : petite croix de visée
        const c = 7 * dpr;
        ctx.strokeStyle = rgba(CORAL, 0.55 * a);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.moveTo(tmp.x - c, tmp.y);
        ctx.lineTo(tmp.x + c, tmp.y);
        ctx.moveTo(tmp.x, tmp.y - c);
        ctx.lineTo(tmp.x, tmp.y + c);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // ---- Dessin -------------------------------------------------------------------------------
  function drawDipoles() {
    const lw = Math.max(1, dpr * 0.9);
    ctx.lineWidth = lw;
    for (const d of dipoles) {
      for (let li = 0; li < d.L.length; li++) {
        const L = d.L[li];
        const a = 0.25 - li * 0.022;
        ctx.strokeStyle = rgba(
          li % 2 ? SLATE : CYAN,
          Math.max(0.09, a) * (0.75 + col.env * 0.5),
        );
        for (const lobe of [-1, 1]) {
          ctx.beginPath();
          const n = 52;
          for (let i = 0; i <= n; i++) {
            const th = 0.1 + ((Math.PI - 0.2) * i) / n;
            dipolePt(d, L, th, lobe, tmp);
            if (i === 0) ctx.moveTo(tmp.x, tmp.y);
            else ctx.lineTo(tmp.x, tmp.y);
          }
          ctx.stroke();
        }
      }
      // Axe + pôles
      const c = Math.cos(d.ang), s = Math.sin(d.ang), ax = d.S * 0.5;
      ctx.strokeStyle = rgba(INK, 0.1);
      ctx.beginPath();
      ctx.moveTo(d.x - s * ax, d.y + c * ax);
      ctx.lineTo(d.x + s * ax, d.y - c * ax);
      ctx.stroke();
      ctx.fillStyle = rgba(CORAL, 0.5);
      ctx.fillRect(
        Math.round(d.x - s * ax) - dpr,
        Math.round(d.y + c * ax) - dpr,
        2 * dpr,
        2 * dpr,
      );
      ctx.fillStyle = rgba(CYAN, 0.55);
      ctx.fillRect(
        Math.round(d.x + s * ax) - dpr,
        Math.round(d.y - c * ax) - dpr,
        2 * dpr,
        2 * dpr,
      );
    }
  }

  function drawWaves(dtSec) {
    const lw = Math.max(1, dpr * 0.9);
    const stepX = 6 * dpr;
    for (const wv of waves) {
      // Pics corail occasionnels (impulsion de l'instrument)
      wv.nextSpike -= dtSec;
      if (!wv.spike && wv.nextSpike <= 0) {
        wv.spike = {
          x: rnd() * W,
          wd: (26 + rnd() * 30) * dpr,
          amp: (36 + rnd() * 40) * dpr,
          env: 0,
          age: 0,
          life: 2.4 + rnd() * 1.4,
        };
        wv.nextSpike = 9 + rnd() * 16;
      }
      const sp = wv.spike;
      if (sp) {
        sp.age += dtSec;
        sp.x += 55 * dpr * dtSec;
        sp.env = Math.sin(Math.min(1, sp.age / sp.life) * Math.PI);
        if (sp.age >= sp.life) wv.spike = null;
      }
      let boostA = 1;
      if (col.env > 0.01) boostA += col.env * 0.35;
      ctx.strokeStyle = rgba(wv.col, wv.a * boostA);
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (let x = -stepX; x <= W + stepX; x += stepX) {
        const y = waveY(wv, x, t);
        if (x <= -stepX + 0.1) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (sp && sp.env > 0.05) {
        ctx.strokeStyle = rgba(CORAL, 0.8 * sp.env);
        ctx.lineWidth = lw * 1.25;
        ctx.beginPath();
        const xa = sp.x - sp.wd * 2.6, xb = sp.x + sp.wd * 2.6;
        for (let x = xa; x <= xb; x += stepX * 0.5) {
          const y = waveY(wv, x, t);
          if (x === xa) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  // Champ magnétique du collisionneur : anneaux-guides concentriques (cyan à droite / corail à gauche)
  function drawColliderField() {
    if (col.env < 0.01 || col.r < 4) return;
    const lw = Math.max(1, dpr * 0.9);
    ctx.lineWidth = lw;
    for (let k = -4; k <= 4; k++) {
      if (k === 0) continue;
      const rr = col.r + k * 26 * dpr;
      if (rr < 4) continue;
      const a = 0.16 * col.env * (1 - Math.abs(k) / 5);
      ctx.strokeStyle = rgba(CYAN, a);
      ctx.beginPath();
      ctx.arc(col.x, col.y, rr, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = rgba(CORAL, a);
      ctx.beginPath();
      ctx.arc(col.x, col.y, rr, Math.PI / 2, Math.PI * 1.5);
      ctx.stroke();
    }
    // Graduations angulaires de précision
    ctx.strokeStyle = rgba(INK, 0.2 * col.env);
    ctx.beginPath();
    const n = 72;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const major = i % 6 === 0;
      const r0 = col.r + 44 * dpr, r1 = r0 + (major ? 9 : 4) * dpr;
      ctx.moveTo(col.x + Math.cos(a) * r0, col.y + Math.sin(a) * r0);
      ctx.lineTo(col.x + Math.cos(a) * r1, col.y + Math.sin(a) * r1);
    }
    ctx.stroke();
  }

  function syncCollider(dtSec) {
    const cl = window.__collider;
    const on = !!(cl && cl.active && cl.r >= 1);
    if (on) {
      const rect = canvas.getBoundingClientRect();
      const kx = W / Math.max(1, rect.width), ky = H / Math.max(1, rect.height);
      col.x = (cl.x - rect.left) * kx;
      col.y = (cl.y - rect.top) * ky;
      col.r = cl.r * kx;
    }
    col.env += ((on ? 1 : 0) - col.env) * Math.min(1, dtSec * (on ? 4 : 2.5));
    if (col.env < 0.004) col.env = 0;
  }

  function frame(dtSec) {
    t += dtSec * o.speed;
    syncCollider(dtSec);
    updateDipoles();
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(statics, 0, 0);
    drawDipoles();
    drawWaves(dtSec);
    drawColliderField();
    drawPulses(dtSec);
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(4, (r.width * dpr) | 0);
    const h = Math.max(4, (r.height * dpr) | 0);
    if (Math.abs(w - W) < 4 && Math.abs(h - H) < 4) return;
    W = canvas.width = w;
    H = canvas.height = h;
    for (const k in sprites) delete sprites[k];
    buildStatics();
    initWaves();
    initDipoles();
    updateDipoles();
    initPulses();
    frame(0.0001);
  }

  function applyStyle() {
    canvas.style.filter = "none";
    canvas.style.opacity = Math.min(0.9, +(o.opacity * 0.94).toFixed(2));
  }

  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    frame(dt);
  }

  function start() {
    if (dead || reduced) return;
    cancelAnimationFrame(raf);
    lastNow = 0;
    raf = requestAnimationFrame(loop);
  }
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    lastNow = 0;
  }
  const onVis = () => {
    document.hidden ? stop() : start();
  };
  document.addEventListener("visibilitychange", onVis);
  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);
  resize();
  applyStyle();
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      if (!dead && W) {
        buildStatics();
        if (reduced) frame(0.0001);
      }
    });
  }
  start();

  return {
    set(k, val) {
      o[k] = val;
      if (k === "opacity") applyStyle();
    },
    destroy() {
      dead = true;
      stop();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    },
  };
}
