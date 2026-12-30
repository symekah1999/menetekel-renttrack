import { dodecahedron, fieldAt, harmonics, icosahedron, rk4, saddle, solveArm, waveAt, type Harmonic, type Wire } from "./field";

export interface StemMetrics { rate: number; lived: number; daily: number[] }
export interface StemEngine { setMetrics(m: StemMetrics): void; setPlace(path: string): void; destroy(): void }

const TAU = Math.PI * 2;
const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", "Roboto Mono", Consolas, monospace';
const NOTES = ["R = Σ paidᵢ / Σ dueᵢ", "dB/dt = due(t) − paid(t)", "C(t) = ∫₀ᵗ p(τ) dτ", "A = P(1 + r/n)ⁿᵗ"];
const NET = saddle(9);
const PANELS = ".card, .hero-card, .tbl-wrap, .sheet, .kpi, .tcard, .sumbar, .ucard, .urow, .stage-wrap, .film-card, .notice, .bubble, .feed-list";

/**
 * How it stays light:
 *   - buffers are made once and reused, so frames leave nothing to clean up;
 *   - strokes are gathered into a few paths rather than drawn one by one;
 *   - it stops when the tab is hidden or a window covers the page, slows when
 *     nobody has touched the app for a while, and on phones draws at half rate,
 *     waits while the page is being scrolled, and rests when idle;
 *   - it times itself, and drops detail for good if the device can't keep up.
 * In Calm mode, or with reduced motion, it draws a single still picture.
 */
export function createStemEngine(host: HTMLElement, stillCv: HTMLCanvasElement, liveCv: HTMLCanvasElement): StemEngine | null {
  const s = stillCv.getContext("2d"), g = liveCv.getContext("2d");
  if (!s || !g) return null;
  const root = document.documentElement;
  const touch = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)"), dusk = window.matchMedia("(prefers-color-scheme: dark)");

  let w = 0, h = 0, left = 0, dpr = 1, tier = 0, raf = 0, dead = false;
  let ink = "#1f4a75", glow = "#2c6fb8", scope = "#0b7f6d", dark = false;
  let path = "", t = 0, last = 0, drawn = 0, tick = 0;
  let input = performance.now(), scrolled = 0, moved = 0, covered = false;
  const pole = { x: 0, y: 0, k: 0 }, aim = { x: 0, y: 0, k: 0 }, tip = { x: 0, y: 0 };
  let hs: Harmonic[] = [], rate = 0, rateNow = 0, lived = 1;
  let quiet0: { x: number; y: number; w: number; h: number }[] | null = null; // text lying straight on the background, kept clear
  let ring: { x: number; y: number } | null = null, ringEl: Element | null = null;
  const v = new Float32Array(2), p = new Float32Array(2), pts = new Float32Array(64 * 3);
  const field = (o: Float32Array, x: number, y: number) => fieldAt(o, x, y, t, w, h, pole);
  // Frame timing: whole windows of 50 frames, and two slow ones in a row before giving anything up.
  let win = 0, winMs = 0, slow = 0, settle = performance.now() + 3500;

  const calm = () => reduce.matches || root.hasAttribute("data-calm") || tier >= 3;

  function colours() {
    const c = getComputedStyle(host), read = (n: string, d: string) => c.getPropertyValue(n).trim() || d;
    ink = read("--draft", ink); glow = read("--field", glow); scope = read("--scope", scope);
    const set = root.getAttribute("data-theme"); dark = set === "dark" || (set !== "light" && dusk.matches);
  }

  function size() {
    const b = host.getBoundingClientRect();
    if (!b.width || !b.height) return;
    w = Math.round(b.width); h = Math.round(b.height); left = b.left;
    dpr = Math.min(touch ? 1.5 : tier ? 1 : 2, window.devicePixelRatio || 1);
    for (const cv of [stillCv, liveCv]) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ringEl = null; quiet0 = null;
    etch(); draw();
  }

  const home = () => path === "/dashboard";
  /** The centre of the polar rings: the collection gauge on the dashboard, the top corner elsewhere. */
  function hub() {
    if (home() && !touch) {
      if (!ringEl?.isConnected) { ringEl = document.querySelector(".hero-card .ring"); ring = null; }
      if (ringEl && !ring) { const b = ringEl.getBoundingClientRect(); ring = { x: b.left + b.width / 2 - left, y: b.top + b.height / 2 + window.scrollY }; }
      if (ring) return { x: ring.x, y: ring.y - window.scrollY };
    }
    return { x: w - (touch ? 40 : 122), y: touch ? 190 : 138 };
  }

  /** What never moves: axes, scales, notation. Drawn once for each size, page and theme. */
  function etch() {
    const c = s!; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = ink; c.lineWidth = 1;
    // Cartesian axes on the 200-pixel lines of the plate, with ruled ticks.
    const ax = Math.round(w * 0.5 / 200) * 200 + 0.5 - (left % 200), ay = Math.round(h * 0.66 / 200) * 200 + 0.5;
    c.globalAlpha = 0.16; c.beginPath(); c.moveTo(0, ay); c.lineTo(w, ay); c.moveTo(ax, 0); c.lineTo(ax, h);
    for (let x = ax % 40; x < w; x += 40) { c.moveTo(x, ay - 4); c.lineTo(x, ay + 4); }
    for (let y = ay % 40; y < h; y += 40) { c.moveTo(ax - 4, y); c.lineTo(ax + 4, y); }
    // Logarithmic ticks up the right edge.
    for (let d = 0; d < 3; d++) for (let n = 1; n < 10; n++) { const y = h - 90 - (d + Math.log10(n)) * (h - 260) / 3; c.moveTo(w, y); c.lineTo(w - (n === 1 ? 12 : 6), y); }
    c.stroke();
    if (touch) return;
    // The ruler along the top.
    c.globalAlpha = 0.5; c.beginPath();
    for (let x = 0; x < w; x += 5) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, x % 100 === 0 ? 12 : x % 50 === 0 ? 9 : x % 10 === 0 ? 6 : 3); }
    c.stroke();
    if (w >= 940) {
      c.font = `13px ${MONO}`; c.textAlign = "right"; c.globalAlpha = dark ? 0.42 : 0.46;
      if (!home()) NOTES.forEach((n, i) => c.fillText(n, w - 216, 98 + i * 27));
    }
  }

  function wire(m: Wire, cx: number, cy: number, r: number, ax: number, ay: number) {
    const ca = Math.cos(ax), sa = Math.sin(ax), cb = Math.cos(ay), sb = Math.sin(ay), out = m.points.length * 2 > pts.length ? big : pts;
    for (let i = 0; i < m.points.length; i++) {
      const [x, y, z] = m.points[i], x1 = x * cb + z * sb, z1 = z * cb - x * sb;
      out[i * 2] = cx + x1 * r; out[i * 2 + 1] = cy + (y * ca - z1 * sa) * r;
    }
    g!.beginPath();
    for (const [a, b] of m.edges) { g!.moveTo(out[a * 2], out[a * 2 + 1]); g!.lineTo(out[b * 2], out[b * 2 + 1]); }
    g!.stroke();
  }
  const big = new Float32Array(NET.points.length * 2);
  const near = new Float32Array(2400 * 5); // the stretches of field line close to the pole: x1, y1, x2, y2, brightness

  function draw() {
    const c = g!; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    c.lineCap = "round"; c.lineJoin = "round"; c.strokeStyle = c.fillStyle = ink; c.lineWidth = 1;

    // 1. Field lines: Runge-Kutta streamlines, relit around the pointer.
    const lines = tier > 1 ? 7 : touch ? 8 : tier ? 10 : 16, steps = Math.ceil(w / 15 * 1.25);
    let lit = 0;
    c.beginPath();
    for (let i = 0; i < lines; i++) {
      p[0] = -10; p[1] = ((i + 0.5) / lines) * (h + 80) - 40; c.moveTo(p[0], p[1]);
      for (let k = 0; k < steps + 60; k++) {
        const x = p[0], y = p[1];
        rk4(p, pole.k > 0.02 && Math.abs(x - pole.x) + Math.abs(y - pole.y) < 190 ? 6 : 15, field); c.lineTo(p[0], p[1]);
        const far = Math.hypot(p[0] - pole.x, p[1] - pole.y);
        if (pole.k > 0.02 && far < 220 && lit < 2400) { near[lit * 5] = x; near[lit * 5 + 1] = y; near[lit * 5 + 2] = p[0]; near[lit * 5 + 3] = p[1]; near[lit * 5 + 4] = 1 - far / 220; lit++; }
        if (p[0] > w + 20 || p[1] < -60 || p[1] > h + 60) break;
        if (pole.k > 0.2 && Math.abs(p[0] - pole.x) + Math.abs(p[1] - pole.y) < 9) break; // it has reached the pole
      }
    }
    c.globalAlpha = dark ? 0.17 : 0.2; c.stroke();
    if (lit) {
      c.strokeStyle = glow; c.lineWidth = 1.3;
      for (let level = 0; level < 5; level++) {
        c.beginPath();
        for (let i = 0; i < lit; i++) if (Math.min(4, Math.floor(near[i * 5 + 4] * 5)) === level) { c.moveTo(near[i * 5], near[i * 5 + 1]); c.lineTo(near[i * 5 + 2], near[i * 5 + 3]); }
        c.globalAlpha = pole.k * (0.08 + level * 0.15); c.stroke();
      }
      c.lineWidth = 1; c.strokeStyle = ink;
    }

    // Micro-vectors: faint across the plate, brighter near the pole. Four strengths, four strokes.
    const pitch = touch || tier ? 56 : 40, ox = (pitch - (left % pitch)) % pitch;
    for (let level = 0; level < (pole.k > 0.02 ? 4 : 1); level++) {
      c.beginPath();
      for (let y = 0; y <= h; y += pitch) for (let x = ox; x <= w; x += pitch) {
        const pull = pole.k > 0.02 ? Math.max(0, 1 - Math.hypot(x - pole.x, y - pole.y) / 210) * pole.k : 0;
        if ((pull <= 0.02 ? 0 : pull < 0.35 ? 1 : pull < 0.65 ? 2 : 3) !== level) continue;
        field(v, x, y);
        const m = Math.hypot(v[0], v[1]) || 1, l = level ? 9 + level * 2.5 : Math.min(12, 4 + m * 2.4), dx = (v[0] / m) * l, dy = (v[1] / m) * l;
        c.moveTo(x - dx * 0.5, y - dy * 0.5); c.lineTo(x + dx * 0.5, y + dy * 0.5);
        c.lineTo(x + dx * 0.5 - dx * 0.3 - dy * 0.2, y + dy * 0.5 - dy * 0.3 + dx * 0.2);
        if (level) { c.moveTo(x + dx * 0.5, y + dy * 0.5); c.lineTo(x + dx * 0.2 + dy * 0.2, y + dy * 0.2 - dx * 0.2); }
        if (level) { const tx = x - dx * 0.5, ty = y - dy * 0.5; c.moveTo(tx + 1.4, ty); c.arc(tx, ty, 1.4, 0, TAU); }
      }
      c.strokeStyle = level ? glow : ink; c.globalAlpha = [dark ? 0.2 : 0.24, 0.36, 0.6, 0.9][level]; c.lineWidth = level > 1 ? 1.4 : 1; c.stroke();
    }
    c.lineWidth = 1; c.strokeStyle = ink;

    // 2. Polar rings around the gauge, with a turning vernier.
    const o = hub(), R = touch ? 120 : home() ? 176 : 92;
    if (o.y > -420 && o.y < h + 420) {
      c.globalAlpha = 0.14; c.beginPath();
      for (let i = 0; i < 4; i++) { const r = R + i * (home() ? 38 : 34); c.moveTo(o.x + r, o.y); c.arc(o.x, o.y, r, 0, TAU); }
      c.stroke(); c.beginPath();
      const r1 = R + (home() ? 38 : 34), r2 = r1 + (home() ? 38 : 34);
      for (let i = 0; i < 90; i++) { const q = i * TAU / 90 + t * 0.03, e = i % 5 ? 5 : 11; c.moveTo(o.x + r1 * Math.cos(q), o.y + r1 * Math.sin(q)); c.lineTo(o.x + (r1 - e) * Math.cos(q), o.y + (r1 - e) * Math.sin(q)); }
      // Nine divisions against ten: the vernier that slides over the main scale.
      for (let i = 0; i < 40; i++) { const q = i * TAU / 90 * 0.9 - t * 0.05; c.moveTo(o.x + r1 * Math.cos(q), o.y + r1 * Math.sin(q)); c.lineTo(o.x + (r1 + 7) * Math.cos(q), o.y + (r1 + 7) * Math.sin(q)); }
      c.stroke(); c.lineWidth = 2; c.beginPath();
      for (let i = 0; i < 3; i++) { const q = t * 0.12 + i * TAU / 3; c.moveTo(o.x + r2 * Math.cos(q), o.y + r2 * Math.sin(q)); c.arc(o.x, o.y, r2, q, q + 0.62); }
      c.stroke(); c.lineWidth = 1;
    }

    // An arm of two links. Inverse kinematics keeps its tip on the pointer, or on a slow figure of eight.
    if (!touch) {
      const bx = w - 46, by = h - 120, l1 = 210, l2 = 170, arm = solveArm(tip.x - bx, tip.y - by, l1, l2);
      const ex = bx + l1 * Math.cos(arm.shoulder), ey = by + l1 * Math.sin(arm.shoulder), q = arm.shoulder + arm.elbow, fx = ex + l2 * Math.cos(q), fy = ey + l2 * Math.sin(q);
      c.globalAlpha = 0.14; c.beginPath();
      for (const [x1, y1, x2, y2, k] of [[bx, by, ex, ey, 7], [ex, ey, fx, fy, 5]]) { const m = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / m * k, ny = (x2 - x1) / m * k; c.moveTo(x1 + nx, y1 + ny); c.lineTo(x2 + nx, y2 + ny); c.moveTo(x1 - nx, y1 - ny); c.lineTo(x2 - nx, y2 - ny); }
      for (const [x, y, r] of [[bx, by, 13], [bx, by, 5], [ex, ey, 10], [ex, ey, 4], [fx, fy, 7]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); }
      c.moveTo(ex + 34 * Math.cos(arm.shoulder), ey + 34 * Math.sin(arm.shoulder)); c.arc(ex, ey, 34, arm.shoulder, q);
      c.moveTo(fx - 15, fy); c.lineTo(fx + 15, fy); c.moveTo(fx, fy - 15); c.lineTo(fx, fy + 15); c.stroke();
    }

    // 4. Solids in orthographic projection, turning slowly.
    c.globalAlpha = dark ? 0.32 : 0.34;
    if (!home()) wire(icosahedron, o.x, o.y, touch ? 58 : 68, 0.5 + t * 0.05, t * 0.11);
    else if (!touch) wire(dodecahedron, w * 0.56, 92 - window.scrollY, 34, 0.4 + t * 0.06, t * 0.13);
    if (!touch) { c.globalAlpha = 0.2; wire(NET, w * 0.27, h - 190, 150, -0.62, t * 0.08); }

    // 3. The oscilloscope: the month's daily receipts as Fourier harmonics, its height the collection rate.
    const floor = h - (touch ? 118 : 104), amp = 8 + 30 * rateNow, x0 = 14, x1 = w - 14, span = x1 - x0;
    c.strokeStyle = ink; c.globalAlpha = 0.26; c.beginPath(); c.moveTo(x0, floor); c.lineTo(x1, floor);
    for (let i = 0; i <= 31; i++) { const x = x0 + span * i / 31, e = i % 5 ? 3 : 7; c.moveTo(x, floor - e); c.lineTo(x, floor + e); }
    c.stroke(); c.beginPath();
    for (let x = x0, i = 0; x <= x1; x += 4, i++) { const y = floor - waveAt(hs, ((x - x0) / span) * (0.6 + lived) - t * 0.035) * amp * 1.5; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
    c.strokeStyle = scope; c.lineWidth = 5; c.globalAlpha = 0.12; c.stroke(); c.lineWidth = 1.5; c.globalAlpha = 0.75; c.stroke(); c.lineWidth = 1;

    // Keep loose text clear: headings and paragraphs with no panel behind them. The drawing fades out around each.
    if (!quiet0) {
      quiet0 = [];
      for (const el of document.querySelectorAll(".app-main h1, .app-main h2, .app-main h3, .app-main p, .app-main .month-nav, .app-main footer")) {
        if (quiet0.length > 23 || el.closest(PANELS)) continue;
        const q = el.getBoundingClientRect(); if (q.width) quiet0.push({ x: q.left - left, y: q.top + window.scrollY, w: /^H/.test(el.tagName) ? Math.min(q.width, 300) : q.width, h: q.height });
      }
    }
    c.globalCompositeOperation = "destination-out"; c.globalAlpha = 0.34;
    for (const q of quiet0) {
      const y = q.y - window.scrollY; if (y > h + 40 || y + q.h < -40) continue;
      for (let e = 1; e < 26; e += 6) { c.beginPath(); c.roundRect?.(q.x - e, y - e, q.w + e * 2, q.h + e * 2, 6 + e); c.fill(); }
    }
    c.globalCompositeOperation = "source-over";

    // The readout, under the ruler: how far the pointer is from the hub, and the field's strength there.
    if (!touch) {
      field(v, aim.x, aim.y); const sign = (n: number) => (n < 0 ? "−" : "+") + String(Math.abs(Math.round(n))).padStart(4, "0");
      c.fillStyle = ink; c.font = `600 11px ${MONO}`; c.textAlign = "right"; c.globalAlpha = 0.72;
      c.fillText(`ΔX ${sign(aim.x - o.x)}   ΔY ${sign(o.y - aim.y)}   VECTOR_MAG ${Math.hypot(v[0], v[1]).toFixed(2)}`, w - 18, 25);
      c.fillStyle = "#d0482f"; c.globalAlpha = 0.9 * aim.k; c.beginPath(); c.moveTo(aim.x - 4, 0); c.lineTo(aim.x + 4, 0); c.lineTo(aim.x, 9); c.fill();
    }
    c.globalAlpha = 1;
  }

  function step(dt: number) {
    t += dt;
    const ease = 1 - Math.exp(-dt * 9);
    pole.x += (aim.x - pole.x) * ease; pole.y += (aim.y - pole.y) * ease; pole.k += (aim.k - pole.k) * (1 - Math.exp(-dt * 4));
    rateNow += (rate - rateNow) * (1 - Math.exp(-dt * 1.6));
    const free = aim.k < 0.5, gx = free ? w - 260 + 90 * Math.sin(t * 0.21) : aim.x, gy = free ? h - 300 + 70 * Math.sin(t * 0.42) : aim.y, slack = 1 - Math.exp(-dt * 2.4);
    tip.x += (gx - tip.x) * slack; tip.y += (gy - tip.y) * slack;
  }

  function measure(ms: number, now: number) {
    if (now < settle || ms > 250) { win = winMs = 0; return; }
    winMs += ms;
    if (++win < 50) return;
    slow = winMs / win > 25 ? slow + 1 : 0; win = winMs = 0;
    if (slow < 2) return;
    slow = 0; tier++; settle = now + 1500;
    if (tier >= 2) root.setAttribute("data-frost", "off");
    size();
  }

  function frame(now: number) {
    raf = 0;
    if (dead) return;
    const idle = now - input;
    if (calm() || document.hidden || (touch && idle > 25_000)) { last = 0; return; }
    raf = requestAnimationFrame(frame);
    if (last) measure(now - last, now);
    last = now;
    if (++tick % 20 === 0) { covered = !!document.querySelector(".backdrop, .film, .review, .cmdk-wrap"); ring = null; quiet0 = null; }
    if (covered || (touch && now - scrolled < 180)) { drawn = now; return; }
    const gap = !touch && idle > 45_000 ? 80 : touch || tier >= 2 ? 31 : 0;
    if (now - drawn < gap) return;
    step(Math.min(0.05, (now - drawn) / 1000)); drawn = now; draw();
  }
  const wake = () => { if (!raf && !dead && !calm() && !document.hidden) { last = 0; drawn = performance.now(); raf = requestAnimationFrame(frame); } };

  const point = (e: PointerEvent) => { input = performance.now(); aim.x = e.clientX - left; aim.y = e.clientY; if (aim.k < 0.5 && pole.k < 0.05) { pole.x = aim.x; pole.y = aim.y; } aim.k = aim.x < 0 ? 0 : 1; if (touch) { clearTimeout(moved); moved = window.setTimeout(() => { aim.k = 0; }, 900); } wake(); };
  const gone = () => { aim.k = 0; };
  const scroll = () => { scrolled = input = performance.now(); if (calm() && !touch) { if (home()) draw(); } else wake(); };
  const typed = () => { input = performance.now(); wake(); };
  const shown = () => { if (!document.hidden) { input = performance.now(); settle = input + 1500; wake(); } };
  const look = () => { colours(); etch(); if (calm()) { cancelAnimationFrame(raf); raf = 0; pole.k = aim.k = 0; rateNow = rate; draw(); } else wake(); };

  const box = new ResizeObserver(size), theme = new MutationObserver(look);
  colours(); aim.x = 0; box.observe(host);
  theme.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-calm"] });
  const quiet = { passive: true } as const;
  window.addEventListener("pointermove", point, quiet); window.addEventListener("pointerdown", point, quiet);
  window.addEventListener("scroll", scroll, quiet); window.addEventListener("keydown", typed, quiet);
  document.addEventListener("visibilitychange", shown); root.addEventListener("pointerleave", gone);
  liveCv.addEventListener("contextrestored", size); reduce.addEventListener("change", look); dusk.addEventListener("change", look);
  wake();

  return {
    setMetrics(m) {
      hs = harmonics(m.daily, 4 + Math.round(m.lived * 5)); rate = m.rate; lived = m.lived;
      if (calm()) { rateNow = rate; draw(); }
    },
    setPlace(to) { path = to; ring = null; quiet0 = null; ringEl = null; settle = performance.now() + 2500; if (w) { etch(); if (calm()) draw(); else wake(); } },
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(moved); box.disconnect(); theme.disconnect(); root.removeAttribute("data-frost");
      window.removeEventListener("pointermove", point); window.removeEventListener("pointerdown", point);
      window.removeEventListener("scroll", scroll); window.removeEventListener("keydown", typed);
      document.removeEventListener("visibilitychange", shown); root.removeEventListener("pointerleave", gone);
      liveCv.removeEventListener("contextrestored", size); reduce.removeEventListener("change", look); dusk.removeEventListener("change", look);
      stillCv.width = stillCv.height = liveCv.width = liveCv.height = 0; // hand the memory back at once
    },
  };
}
