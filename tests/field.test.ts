import { describe, expect, it } from "vitest";
import { dodecahedron, fieldAt, harmonics, icosahedron, rk4, saddle, solveArm, waveAt } from "../lib/field";

describe("the living background's mathematics", () => {
  it("follows a circle with Runge-Kutta without drifting off it", () => {
    const p = new Float32Array([100, 0]);
    for (let i = 0; i < 400; i++) rk4(p, 5, (o, x, y) => { o[0] = -y; o[1] = x; });
    expect(Math.hypot(p[0], p[1])).toBeCloseTo(100, 1);
  });
  it("bends towards the pole, and not at all when the pole is absent", () => {
    const off = new Float32Array(2), on = new Float32Array(2), none = new Float32Array(2);
    fieldAt(off, 500, 400, 0, 1000, 800, { x: 500, y: 500, k: 0 });
    fieldAt(on, 500, 400, 0, 1000, 800, { x: 500, y: 500, k: 1 });
    fieldAt(none, 500, 400, 0, 1000, 800, { x: 0, y: 0, k: 0 });
    expect(on[1]).toBeGreaterThan(off[1] + 0.5);
    expect([...off]).toEqual([...none]);
  });
  it("puts the tip of the arm on the target, or as near as it reaches", () => {
    const tip = (s: number, e: number) => [120 * Math.cos(s) + 90 * Math.cos(s + e), 120 * Math.sin(s) + 90 * Math.sin(s + e)];
    const near = solveArm(100, 80, 120, 90), [x, y] = tip(near.shoulder, near.elbow);
    expect(x).toBeCloseTo(100, 3); expect(y).toBeCloseTo(80, 3);
    const far = solveArm(1000, 0, 120, 90);
    expect(tip(far.shoulder, far.elbow)[0]).toBeCloseTo(210, 1);
  });
  it("finds the harmonics of a signal and stays within bounds", () => {
    const hs = harmonics(Array.from({ length: 32 }, (_, i) => Math.cos((2 * Math.PI * 3 * i) / 32)), 8);
    expect(hs.reduce((m, h) => (h.amp > m.amp ? h : m)).k).toBe(3);
    const real = harmonics([0, 9000, 21000, 0, 5000, 0, 0, -5000, 0, 700], 9);
    for (let u = 0; u < 1; u += 0.01) expect(Math.abs(waveAt(real, u))).toBeLessThanOrEqual(1.0001);
    expect(harmonics([0, 0, 0, 0], 4)).toEqual([]);
  });
  it("builds true solids", () => {
    expect([icosahedron.points.length, icosahedron.edges.length]).toEqual([12, 30]);
    expect([dodecahedron.points.length, dodecahedron.edges.length]).toEqual([20, 30]);
    expect(saddle(8).points).toHaveLength(81);
  });
});
