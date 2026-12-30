/**
 * The mathematics behind the living background. Pure functions only: no
 * drawing, no page, no records. Tested in tests/field.test.ts.
 */

export interface Pole { x: number; y: number; k: number } // k: 0 (absent) to 1 (full strength)

const REACH = 90; // how far, in pixels, a pole keeps most of its pull

/** The field at a point: a steady drift, three slow whirls, and the pointer as a magnetic pole. Written into `out`. */
export function fieldAt(out: Float32Array, x: number, y: number, t: number, w: number, h: number, pole: Pole): void {
  let fx = 1, fy = 0.18 * Math.sin(x / 260 + t * 0.11);
  for (let i = 0; i < 3; i++) {
    const cx = w * (0.18 + 0.32 * i) + 70 * Math.sin(t * 0.07 + i * 2.1), cy = h * (i === 1 ? 0.74 : 0.34) + 60 * Math.cos(t * 0.06 + i * 1.7);
    const dx = x - cx, dy = y - cy, s = ((i === 1 ? -1 : 1) * 150) / (dx * dx + dy * dy + 26000) ;
    fx += -dy * s; fy += dx * s;
  }
  if (pole.k > 0.001) {
    const dx = pole.x - x, dy = pole.y - y, s = (pole.k * 3.4 * REACH) / (dx * dx + dy * dy + REACH * REACH);
    // Mostly pull, with a little turn, so lines bend in and slip past.
    fx += dx * s * 0.62 - dy * s * 0.4; fy += dy * s * 0.62 + dx * s * 0.4;
  }
  out[0] = fx; out[1] = fy;
}

const a = new Float32Array(2), b = new Float32Array(2), c = new Float32Array(2), d = new Float32Array(2);

/** One fourth-order Runge-Kutta step of fixed length along a direction field. `p` is moved in place. */
export function rk4(p: Float32Array, step: number, f: (out: Float32Array, x: number, y: number) => void): void {
  const unit = (v: Float32Array) => { const m = Math.hypot(v[0], v[1]) || 1; v[0] /= m; v[1] /= m; };
  f(a, p[0], p[1]); unit(a);
  f(b, p[0] + (a[0] * step) / 2, p[1] + (a[1] * step) / 2); unit(b);
  f(c, p[0] + (b[0] * step) / 2, p[1] + (b[1] * step) / 2); unit(c);
  f(d, p[0] + c[0] * step, p[1] + c[1] * step); unit(d);
  p[0] += (step / 6) * (a[0] + 2 * b[0] + 2 * c[0] + d[0]);
  p[1] += (step / 6) * (a[1] + 2 * b[1] + 2 * c[1] + d[1]);
}

/** Two-joint inverse kinematics: the angles that put the tip of the arm on a point, or as near as it reaches. */
export function solveArm(dx: number, dy: number, l1: number, l2: number): { shoulder: number; elbow: number } {
  const r = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(dx, dy)));
  const elbow = Math.acos(Math.max(-1, Math.min(1, (r * r - l1 * l1 - l2 * l2) / (2 * l1 * l2))));
  return { shoulder: Math.atan2(dy, dx) - Math.atan2(l2 * Math.sin(elbow), l1 + l2 * Math.cos(elbow)), elbow };
}

export interface Harmonic { k: number; amp: number; phase: number }

/** The first few Fourier harmonics of a signal, scaled so they can never add up to more than 1. */
export function harmonics(signal: number[], count: number): Harmonic[] {
  const n = signal.length, out: Harmonic[] = [];
  for (let k = 1; k <= Math.min(count, Math.floor(n / 2)); k++) {
    let re = 0, im = 0;
    for (let i = 0; i < n; i++) { const w = (2 * Math.PI * k * i) / n; re += signal[i] * Math.cos(w); im -= signal[i] * Math.sin(w); }
    out.push({ k, amp: Math.hypot(re, im), phase: Math.atan2(im, re) });
  }
  const sum = out.reduce((s, h) => s + h.amp, 0);
  return sum > 1e-9 ? out.map((h) => ({ ...h, amp: h.amp / sum })) : [];
}

export function waveAt(hs: Harmonic[], u: number): number {
  let v = 0;
  for (const h of hs) v += h.amp * Math.cos(2 * Math.PI * h.k * u + h.phase);
  return v;
}

export interface Wire { points: number[][]; edges: [number, number][] }

/** Joins every pair of points that sits at the shortest distance: exactly the edges of a Platonic solid. */
function joined(points: number[][]): Wire {
  const dist = (p: number[], q: number[]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  let min = Infinity;
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) min = Math.min(min, dist(points[i], points[j]));
  const edges: [number, number][] = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) if (dist(points[i], points[j]) < min * 1.01) edges.push([i, j]);
  const r = Math.hypot(...points[0]);
  return { points: points.map((p) => p.map((v) => v / r)), edges };
}
const PHI = (1 + Math.sqrt(5)) / 2, S = [-1, 1];
export const icosahedron = joined(S.flatMap((i) => S.flatMap((j) => [[0, i, j * PHI], [i, j * PHI, 0], [j * PHI, 0, i]])));
export const dodecahedron = joined([
  ...S.flatMap((i) => S.flatMap((j) => S.map((k) => [i, j, k]))),
  ...S.flatMap((i) => S.flatMap((j) => [[0, i / PHI, j * PHI], [i / PHI, j * PHI, 0], [j * PHI, 0, i / PHI]])),
]);

/** z = x² − y², the hyperbolic paraboloid, as a net of n by n lines. */
export function saddle(n: number): Wire {
  const points: number[][] = [], edges: [number, number][] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const x = (i / n) * 2 - 1, z = (j / n) * 2 - 1;
    points.push([x, (x * x - z * z) * 0.62, z]);
    const at = i * (n + 1) + j;
    if (j < n) edges.push([at, at + 1]);
    if (i < n) edges.push([at, at + n + 1]);
  }
  return { points, edges };
}
