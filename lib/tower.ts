import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { FLOORS, unitsForFloor } from "./config";
import type { Phase } from "./scene";
import type { UnitStatus } from "./status";

/** What one window needs to know. The engine knows nothing about rent. */
export interface WindowView { id: string; no: string; status: UnitStatus; fill: number; note: string }

export interface TowerOptions {
  onPick: (id: string) => void;
  onHover: (id: string | null, x: number, y: number) => void;
  /** Hands-off mode: the camera circles slowly by itself (used in the year in review). */
  cinema?: boolean;
  calm: boolean;
}

const BAY = 2.1, FH = 2.35, DEPTH = 6.4, COLS = 7, CORE = 2.2;
const WIDTH = BAY * COLS;
const X0 = -WIDTH / 2 + CORE / 2; // left edge of the first bay
const HEIGHT = FH * FLOORS.length;
const FRONT = DEPTH / 2;

const TONES: Record<UnitStatus, { back: string; fill: string; ink: string }> = {
  paid: { back: "#1f9f70", fill: "#ffd98a", ink: "#3a2500" },
  part: { back: "#3d2f1c", fill: "#f0a92e", ink: "#ffffff" },
  due: { back: "#4c3d86", fill: "#4c3d86", ink: "#e9e2ff" },
  owe: { back: "#8f2f38", fill: "#8f2f38", ink: "#ffe3e1" },
  vacant: { back: "#252238", fill: "#252238", ink: "#8d87ab" },
  none: { back: "#1c1930", fill: "#1c1930", ink: "#837da3" },
};

const SKY: Record<Phase, { top: string; low: string; fog: string; sun: string; sunI: number; amb: number; ground: string; hour: number }> = {
  dawn: { top: "#6f7fc4", low: "#ffd0a8", fog: "#f0c4b0", sun: "#ffc08a", sunI: 2.2, amb: 1.3, ground: "#8a9a74", hour: 6.6 },
  day: { top: "#3f86d8", low: "#d6ecff", fog: "#cfe3f5", sun: "#fff3dc", sunI: 3.0, amb: 1.7, ground: "#86a869", hour: 13 },
  dusk: { top: "#2f2766", low: "#ff9a63", fog: "#b96f74", sun: "#ff9a5a", sunI: 1.7, amb: 1.0, ground: "#4e5a4a", hour: 17.9 },
  night: { top: "#070615", low: "#2b2060", fog: "#1a1440", sun: "#a9b4ff", sunI: 0.7, amb: 0.55, ground: "#1d2a2a", hour: 21 },
};

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function seeded(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
}

interface Pane {
  id: string;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  frame: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  halo: THREE.Sprite;
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  sig: string;
  status: UnitStatus;
  glow: number; // current brightness, eases towards `aim`
  aim: number;
  wait: number; // ms before it starts to light, so floors light from the ground up
  order: number;
  hotUntil: number;
}

/**
 * Menetekel Apartments in 3D. Each unit is a window on the front of the block:
 * lit when it is paid, half-lit when part-paid, dark red when it owes.
 *
 * It draws only while something is moving and it is on screen, so it costs no
 * battery when it is standing still.
 */
export class Tower {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
  private controls: OrbitControls;
  private panes = new Map<string, Pane>();
  private sun = new THREE.DirectionalLight("#fff", 2);
  private hemi = new THREE.HemisphereLight("#fff", "#556", 1);
  private ground: THREE.MeshStandardMaterial;
  private stars: THREE.Points;
  private orb: THREE.Sprite;
  private lamps: THREE.PointLight[] = [];
  private cityMat = new THREE.MeshStandardMaterial({ color: "#8d8bb0", roughness: 1 });
  private leafMat = new THREE.MeshStandardMaterial({ color: "#4f7f4a", roughness: 1 });
  private floaters: { s: THREE.Sprite; t0: number }[] = [];
  private phase: Phase = "day";
  private raf = 0;
  private last = 0;
  private awakeUntil = 0;
  private onScreen = true;
  private dead = false;
  private flight: { t0: number; ms: number; p0: THREE.Vector3; p1: THREE.Vector3; q0: THREE.Vector3; q1: THREE.Vector3 } | null = null;
  private selected: string | null = null;
  private trash: { dispose: () => void }[] = [];
  private ro: ResizeObserver;
  private io: IntersectionObserver;
  private down: { x: number; y: number } | null = null;
  private off: (() => void)[] = [];

  constructor(private el: HTMLElement, private opt: TowerOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Something for glass, paint and brass to reflect. Drawn once, then reused.
    const pm = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment();
    this.scene.environment = this.keep(pm.fromScene(room, 0.04)).texture;
    room.dispose(); pm.dispose();
    const cv = this.renderer.domElement;
    cv.setAttribute("aria-hidden", "true");
    el.appendChild(cv);

    this.ground = this.keep(new THREE.MeshStandardMaterial({ color: "#86a869", roughness: 1, map: this.grain(3, 60, 0.62), envMapIntensity: 0.3 }));
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -18; sc.right = 18; sc.top = 18; sc.bottom = -8; sc.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.scene.add(this.sun, this.hemi);

    this.buildBlock();
    this.buildStreet();
    this.stars = this.buildStars();
    this.orb = this.glowSprite("#ffffff", 1);
    this.scene.add(this.orb);

    this.controls = new OrbitControls(this.camera, cv);
    this.controls.enablePan = false;
    this.controls.enableDamping = !opt.calm;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 46;
    this.controls.minPolarAngle = Math.PI * 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.505;
    this.controls.minAzimuthAngle = -Math.PI * 0.42;
    this.controls.maxAzimuthAngle = Math.PI * 0.42;
    this.controls.enabled = !opt.cinema;
    this.controls.addEventListener("change", () => this.wake(120));
    // A finger moving up or down still scrolls the page; sideways turns the building.
    cv.style.touchAction = opt.cinema ? "auto" : "pan-y";

    this.listen(cv);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(el);
    this.io = new IntersectionObserver(([e]) => { this.onScreen = e.isIntersecting; if (this.onScreen) this.wake(200); });
    this.io.observe(el);

    this.setPhase("day");
    this.resize();
    const h = this.home();
    this.controls.target.copy(h.target);
    if (opt.calm || opt.cinema) this.camera.position.copy(h.pos);
    else {
      this.camera.position.copy(h.pos).add(new THREE.Vector3(-16, 9, 9));
      this.flyTo(h.pos, h.target, 1900);
    }
    this.controls.update();
    this.wake(400);
  }

  /* ---------- public ---------- */

  setWindows(list: WindowView[], replay: boolean): void {
    for (const w of list) {
      const p = this.panes.get(w.id);
      if (!p) continue;
      const sig = `${w.status}|${w.fill}|${w.note}|${w.no}`;
      if (sig !== p.sig) { p.sig = sig; p.status = w.status; this.paint(p, w); }
      p.aim = w.status === "paid" ? 1 : w.status === "part" ? 0.95 : w.status === "vacant" || w.status === "none" ? 0.7 : 0.85;
      if (this.opt.calm) p.glow = p.aim;
      else if (replay) { p.glow = 0.12; p.wait = p.order * 26; }
    }
    this.haloes();
    this.wake(700);
  }

  /** Light up windows whose money has just arrived. */
  celebrate(ids: Iterable<string>): void {
    if (this.opt.calm) return;
    const now = performance.now();
    for (const id of ids) {
      const p = this.panes.get(id);
      if (!p) continue;
      p.hotUntil = now + 2600;
      const s = this.textSprite("Paid");
      s.position.copy(p.mesh.position).add(new THREE.Vector3(0, 0.9, 1.5));
      this.scene.add(s);
      this.floaters.push({ s, t0: now });
    }
    this.wake(3000);
  }

  select(id: string | null): void {
    if (this.selected === id) return;
    this.selected = id;
    for (const p of this.panes.values()) p.frame.material.color.set(p.id === id ? "#ffb51f" : "#efe9dd");
    const p = id ? this.panes.get(id) : null;
    if (p) {
      const t = p.mesh.position.clone();
      this.flyTo(t.clone().add(new THREE.Vector3(2.4, 1.1, 11)), t, 1100);
    } else {
      const h = this.home();
      this.flyTo(h.pos, h.target, 1000);
    }
  }

  reset(): void { const h = this.home(); this.flyTo(h.pos, h.target, 900); }

  zoom(by: number): void {
    const d = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(d.length() * by, this.controls.minDistance, this.controls.maxDistance);
    this.flyTo(this.controls.target.clone().add(d.setLength(len)), this.controls.target.clone(), 350);
  }

  turn(rad: number): void {
    const s = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    s.theta = THREE.MathUtils.clamp(s.theta + rad, this.controls.minAzimuthAngle, this.controls.maxAzimuthAngle);
    this.flyTo(this.controls.target.clone().add(new THREE.Vector3().setFromSpherical(s)), this.controls.target.clone(), 450);
  }

  setPhase(phase: Phase): void {
    this.phase = phase;
    const s = SKY[phase];
    const c = document.createElement("canvas");
    c.width = 4; c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, s.top); grad.addColorStop(0.72, s.low); grad.addColorStop(1, s.low);
    g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.scene.background = tex;
    const d0 = this.home().pos.distanceTo(this.home().target);
    this.scene.fog = new THREE.Fog(s.fog, d0 + 12, d0 + 90);

    // The sun crosses from right to left as you face the building; at night the same light is the moon.
    const a = ((s.hour - 6) / 12) * Math.PI;
    const dir = phase === "night" ? new THREE.Vector3(14, 20, 22) : new THREE.Vector3(Math.cos(a) * 26, Math.max(7, Math.sin(a) * 28), 22);
    this.sun.position.copy(dir);
    this.sun.color.set(s.sun); this.sun.intensity = s.sunI;
    this.hemi.color.set(s.low); this.hemi.groundColor.set(s.ground).lerp(new THREE.Color("#b9a48f"), 0.65); this.hemi.intensity = s.amb * 0.62; this.scene.environmentIntensity = phase === "night" ? 0.12 : phase === "day" ? 0.5 : 0.34;
    this.ground.color.set(s.ground);
    this.stars.visible = phase === "night";
    this.orb.position.set(phase === "night" ? 26 : dir.x * 1.5, phase === "night" ? 27 : phase === "day" ? 40 : 11, -55);
    this.orb.scale.setScalar(phase === "night" ? 9 : 14);
    (this.orb.material as THREE.SpriteMaterial).color.set(phase === "night" ? "#eef0ff" : s.sun);
    for (const l of this.lamps) l.intensity = phase === "night" ? 26 : phase === "dusk" ? 14 : 0;
    this.cityMat.emissiveIntensity = phase === "night" ? 1.1 : phase === "dusk" ? 0.7 : 0;
    this.cityMat.color.set(phase === "night" ? "#2a2550" : phase === "dusk" ? "#4a3a66" : phase === "dawn" ? "#a48aa8" : "#a9bcd2");
    this.haloes();
    this.renderer.shadowMap.needsUpdate = true;
    this.wake(200);
  }

  setBloom(on: boolean): void { this.leafMat.color.set(on ? "#8b6cc4" : "#4f7f4a"); this.wake(100); }

  dispose(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect(); this.io.disconnect();
    this.off.forEach((f) => f());
    this.controls.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
      for (const x of mats) { (x as THREE.MeshBasicMaterial).map?.dispose(); x.dispose(); }
    });
    if (this.scene.background instanceof THREE.Texture) this.scene.background.dispose();
    this.trash.forEach((t) => t.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /* ---------- building the scene ---------- */

  private keep<T extends { dispose: () => void }>(x: T): T { this.trash.push(x); return x; }

  private box(w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow; m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  /** Fine mottling, tiled: rolled plaster, tarmac or grass depending on how strong and how large it is. */
  private grain(seed: number, repeat: number, low: number): THREE.CanvasTexture {
    const r = seeded(seed), c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!, img = g.createImageData(256, 256);
    const blot = Array.from({ length: 34 }, () => [r() * 256, r() * 256, 14 + r() * 40, (r() - 0.5) * 0.5] as const);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      let v = r() * 0.55 + 0.25;
      for (const [bx, by, br, k] of blot) {
        const dx = Math.min(Math.abs(x - bx), 256 - Math.abs(x - bx)), dy = Math.min(Math.abs(y - by), 256 - Math.abs(y - by));
        const d = Math.hypot(dx, dy) / br;
        if (d < 1) v += k * (1 - d) * (1 - d);
      }
      const q = Math.round(255 * (low + (1 - low) * Math.min(1, Math.max(0, v)))), i = (y * 256 + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = q; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = this.keep(new THREE.CanvasTexture(c));
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 4;
    return t;
  }

  /** The soft dark that gathers where something meets the ground. */
  private contact(x: number, z: number, w: number, d: number, a: number): void {
    this.glowSprite("#fff", 0).material.dispose(); // makes sure the soft round texture exists
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: "#0d0820", map: this.glowTex, transparent: true, opacity: a, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.06, z); m.renderOrder = 1;
    this.scene.add(m);
  }

  private buildBlock(): void {
    const rough = this.grain(21, 4, 0.86);
    const plaster = this.keep(new THREE.MeshStandardMaterial({ color: "#eee1cf", roughness: 0.92, map: rough, bumpMap: rough, bumpScale: 1.4 }));
    const stone = this.keep(new THREE.MeshStandardMaterial({ color: "#5d527e", roughness: 0.82, map: rough, bumpMap: rough, bumpScale: 2 }));
    const slab = this.keep(new THREE.MeshStandardMaterial({ color: "#d2c3b1", roughness: 0.86, map: rough }));
    const violet = this.keep(new THREE.MeshStandardMaterial({ color: "#6a4bc0", roughness: 0.28, metalness: 0.15 }));
    const glass = this.keep(new THREE.MeshStandardMaterial({ color: "#cfe2f2", transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.65, envMapIntensity: 1.8 }));
    const tank = this.keep(new THREE.MeshStandardMaterial({ color: "#1d1d25", roughness: 0.42 }));
    const base = 0.35;

    this.box(WIDTH + 0.5, HEIGHT, DEPTH, plaster, CORE / 2, base + HEIGHT / 2, 0);
    this.box(CORE, HEIGHT + 1.7, DEPTH + 0.7, stone, X0 - CORE / 2, base + (HEIGHT + 1.7) / 2, 0);
    this.box(WIDTH + CORE + 1.4, base, DEPTH + 2.6, slab, 0, base / 2, 0.4);
    // cornice, parapet and the water tanks every Nairobi roof has
    this.box(WIDTH + 1, 0.3, DEPTH + 0.8, violet, CORE / 2, base + HEIGHT + 0.15, 0);
    this.box(WIDTH + 0.5, 0.5, 0.18, plaster, CORE / 2, base + HEIGHT + 0.55, FRONT);
    for (const [i, x] of [2.6, 4.6, 6.4].entries()) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.5, 20), tank);
      t.position.set(x, base + HEIGHT + 1.35, -0.6 - (i % 2) * 0.8);
      t.castShadow = true;
      this.scene.add(t);
      for (let k = 0; k < 4; k++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.725, 0.035, 6, 24), tank);
        rib.rotation.x = Math.PI / 2; rib.position.set(x, base + HEIGHT + 0.85 + k * 0.32, t.position.z);
        this.scene.add(rib);
      }
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.7, 0.2, 20), tank);
      lid.position.set(x, base + HEIGHT + 2.2, t.position.z); lid.castShadow = true;
      this.scene.add(lid);
    }
    // balcony handrails, brushed steel
    const steel = this.keep(new THREE.MeshStandardMaterial({ color: "#c9ced8", roughness: 0.28, metalness: 0.9 }));
    this.contact(0, 1.2, WIDTH + CORE + 9, DEPTH + 9, 0.5);
    // stair-core slits
    const slit = this.keep(new THREE.MeshBasicMaterial({ color: "#ffd9a0" }));
    for (let f = 0; f < FLOORS.length; f++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.25), slit);
      s.position.set(X0 - CORE / 2, base + f * FH + 1.35, (DEPTH + 0.7) / 2 + 0.01);
      if (f > 0) this.scene.add(s); else s.geometry.dispose();
    }
    // the door, and the name over it
    this.box(1.15, 1.9, 0.12, violet, X0 - CORE / 2, base + 0.95, (DEPTH + 0.7) / 2 + 0.05, false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(HEIGHT * 0.7, 1.05), this.keep(new THREE.MeshBasicMaterial({ map: this.signTexture(), transparent: true })));
    sign.rotation.z = Math.PI / 2;
    sign.position.set(X0 - CORE / 2 - 0.55, base + HEIGHT * 0.6, (DEPTH + 0.7) / 2 + 0.02);
    sign.scale.set(1, 0.62, 1);
    this.scene.add(sign);

    let order = 0;
    for (const f of FLOORS) {
      const y = base + f * FH;
      this.box(WIDTH + 0.55, 0.14, 0.4, slab, CORE / 2, y + 0.02, FRONT + 0.1);
      let col = 0;
      for (const u of unitsForFloor(f)) {
        const span = u.merged ? 2 : 1;
        const w = BAY * span - 0.52, h = 1.5;
        const x = X0 + (col + span / 2) * BAY;
        const cy = y + 1.28;
        const frame = new THREE.Mesh(this.frameGeometry(w, h), new THREE.MeshStandardMaterial({ color: "#efe9dd", roughness: 0.38, metalness: 0.12 }));
        frame.position.set(x, cy, FRONT + 0.02);
        frame.castShadow = true;
        this.scene.add(frame);

        const canvas = document.createElement("canvas");
        canvas.width = span === 2 ? 352 : 160; canvas.height = 152;
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = 4;
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
        mesh.position.set(x, cy, FRONT + 0.06);
        const id = `${f}|${u.label}`;
        mesh.userData.id = id;
        this.scene.add(mesh);

        // a small balcony with a glass front, low enough to leave the window readable
        this.box(w + 0.3, 0.09, 0.75, slab, x, y + 0.42, FRONT + 0.4);
        const rail = this.box(w + 0.26, 0.2, 0.04, glass, x, y + 0.55, FRONT + 0.76, false);
        rail.receiveShadow = false;
        this.box(w + 0.3, 0.04, 0.06, steel, x, y + 0.66, FRONT + 0.76);

        const halo = this.glowSprite("#ffd98a", 0.5);
        halo.position.set(x, cy, FRONT + 0.5);
        halo.scale.set(w * 2.1, h * 2.2, 1);
        halo.visible = false;
        this.scene.add(halo);

        this.panes.set(id, { id, mesh, frame, halo, canvas, tex, sig: "", status: "none", glow: 0.5, aim: 0.7, wait: 0, order: order++, hotUntil: 0 });
        col += span;
      }
    }
  }

  private frameGeometry(w: number, h: number): THREE.BufferGeometry {
    const s = new THREE.Shape();
    const a = w / 2 + 0.1, b = h / 2 + 0.1;
    s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath();
    const hole = new THREE.Path();
    hole.moveTo(-w / 2, -h / 2); hole.lineTo(-w / 2, h / 2); hole.lineTo(w / 2, h / 2); hole.lineTo(w / 2, -h / 2); hole.closePath();
    s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  }

  private buildStreet(): void {
    const r = seeded(11);
    const land = new THREE.Mesh(new THREE.CircleGeometry(130, 48), this.ground);
    land.rotation.x = -Math.PI / 2; land.receiveShadow = true;
    this.scene.add(land);
    const tar = this.keep(new THREE.MeshStandardMaterial({ color: "#45434f", roughness: 0.94, map: this.grain(5, 14, 0.6) }));
    const pave = this.keep(new THREE.MeshStandardMaterial({ color: "#b9ac9d", roughness: 0.95, map: this.grain(8, 5, 0.78) }));
    const flat = (w: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
      m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true;
      this.scene.add(m);
    };
    flat(26, 7, pave, 0, 0.02, 7.4);
    flat(200, 5, tar, 0, 0.03, 15);
    const line = this.keep(new THREE.MeshBasicMaterial({ color: "#d8cfae" }));
    for (let x = -60; x <= 60; x += 5) flat(2, 0.12, line, x, 0.04, 15);

    // compound wall with a gap for the gate
    const wall = this.keep(new THREE.MeshStandardMaterial({ color: "#a08fce", roughness: 0.95 }));
    this.box(8.5, 1, 0.25, wall, -8.6, 0.5, 11.4); this.box(12, 1, 0.25, wall, 7.4, 0.5, 11.4);

    // jacarandas
    const trunk = this.keep(new THREE.MeshStandardMaterial({ color: "#5a4334", roughness: 1 }));
    this.keep(this.leafMat); this.keep(this.cityMat);
    const blob = this.keep(new THREE.IcosahedronGeometry(1, 2));
    for (const [x, z, k] of [[-12.6, 6.6, 1.15], [12.4, 6.2, 1.3], [15.5, -3, 1.6], [-15.4, -4, 1.5], [18, 9, 1]] as const) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * k, 0.24 * k, 2.6 * k, 8), trunk);
      t.position.set(x, 1.3 * k, z); t.castShadow = true;
      this.scene.add(t);
      for (let i = 0; i < 16; i++) {
        const l = new THREE.Mesh(blob, this.leafMat);
        const s = (0.42 + r() * 0.52) * k;
        l.scale.set(s, s * 0.8, s);
        l.position.set(x + (r() - 0.5) * 2.4 * k, (2.9 + r() * 1.3) * k, z + (r() - 0.5) * 2.2 * k);
        l.rotation.set(r() * 3, r() * 3, 0);
        l.castShadow = true;
        this.scene.add(l);
      }
    }
    // two parked cars
    const glassCar = this.keep(new THREE.MeshStandardMaterial({ color: "#191c28", roughness: 0.06, metalness: 0.7, envMapIntensity: 1.6 }));
    const rubber = this.keep(new THREE.MeshStandardMaterial({ color: "#17161c", roughness: 0.8 }));
    for (const [x, c] of [[6.4, "#c94f4f"], [9.6, "#e9ecf2"]] as const) {
      const paint = this.keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.2, metalness: 0.35, envMapIntensity: 1.4 }));
      const shell = (w: number, h: number, d: number, rad: number, mat: THREE.Material, px: number, py: number) => {
        const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, rad), mat);
        b.position.set(px, py, 8.6); b.castShadow = true; b.receiveShadow = true;
        this.scene.add(b);
      };
      shell(2.4, 0.5, 1.1, 0.17, paint, x, 0.5);
      shell(1.35, 0.5, 0.96, 0.2, glassCar, x - 0.08, 0.9);
      shell(1.02, 0.1, 0.86, 0.05, paint, x - 0.08, 1.12);
      for (const wx of [-0.72, 0.74]) for (const wz of [-0.5, 0.5]) {
        const tyre = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.16, 18), rubber);
        tyre.rotation.x = Math.PI / 2; tyre.position.set(x + wx, 0.25, 8.6 + wz);
        this.scene.add(tyre);
      }
      this.contact(x, 8.6, 4, 2.6, 0.6);
    }
    // street lamps
    for (const x of [-7.4, 13.8]) {
      this.box(0.1, 4.2, 0.1, tar, x, 2.1, 12.2, false);
      this.box(0.9, 0.08, 0.16, tar, x + 0.4, 4.2, 12.2, false);
      const l = new THREE.PointLight("#ffc98a", 0, 16, 1.7);
      l.position.set(x + 0.7, 4, 12.2);
      this.lamps.push(l); this.scene.add(l);
    }
    // the city behind, one draw call
    const n = 70;
    const face = document.createElement("canvas"), lit = document.createElement("canvas");
    face.width = lit.width = 128; face.height = lit.height = 256;
    const fg = face.getContext("2d")!, lg = lit.getContext("2d")!;
    fg.fillStyle = "#fff"; fg.fillRect(0, 0, 128, 256); lg.fillStyle = "#000"; lg.fillRect(0, 0, 128, 256);
    const q = seeded(77);
    for (let y = 8; y < 250; y += 12) for (let x = 6; x < 120; x += 15) {
      fg.fillStyle = q() > 0.5 ? "#8d99ad" : "#a5afc0"; fg.fillRect(x, y, 9, 7);
      if (q() > 0.68) { lg.fillStyle = q() > 0.3 ? "#ffcf87" : "#c9dcff"; lg.fillRect(x, y, 9, 7); }
    }
    const ft = this.keep(new THREE.CanvasTexture(face)), lt = this.keep(new THREE.CanvasTexture(lit));
    ft.colorSpace = lt.colorSpace = THREE.SRGBColorSpace;
    this.cityMat.map = ft; this.cityMat.emissiveMap = lt; this.cityMat.emissive.set("#ffffff"); this.cityMat.needsUpdate = true;
    const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.cityMat, n);
    const m = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const w = 4 + r() * 6, h = 5 + r() * r() * 34;
      const a = Math.PI * (0.02 + (i / n) * 0.96), dist = 52 + r() * 34;
      m.makeScale(w, h, w);
      m.setPosition(Math.cos(a) * dist, h / 2, -Math.sin(a) * dist);
      city.setMatrixAt(i, m);
    }
    this.scene.add(city);
  }

  private buildStars(): THREE.Points {
    const r = seeded(5);
    const pos: number[] = [];
    for (let i = 0; i < 260; i++) {
      const a = r() * Math.PI, b = 0.12 + r() * 1.2;
      pos.push(Math.cos(a) * Math.cos(b) * 118, Math.sin(b) * 118, -Math.abs(Math.sin(a) * Math.cos(b)) * 118);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false }));
    this.scene.add(p);
    return p;
  }

  private glowSprite(color: string, opacity: number): THREE.Sprite {
    if (!this.glowTex) {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.3, "rgba(255,255,255,0.55)"); grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
      this.glowTex = new THREE.CanvasTexture(c);
    }
    return new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  }
  private glowTex: THREE.CanvasTexture | null = null;

  private textSprite(text: string): THREE.Sprite {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 96;
    const g = c.getContext("2d")!;
    g.fillStyle = "#17805a"; g.beginPath(); g.roundRect(28, 8, 200, 80, 40); g.fill();
    g.fillStyle = "#fff"; g.font = '700 48px "Figtree Variable", "Segoe UI", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 128, 50);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, toneMapped: false, fog: false }));
    s.scale.set(2.2, 0.82, 1);
    s.renderOrder = 10;
    return s;
  }

  private signTexture(): THREE.CanvasTexture {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff4dc"; g.font = '700 96px "Bricolage Grotesque Variable", "Segoe UI", sans-serif';
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText("M E N E T E K E L", 512, 68, 1000);
    const t = this.keep(new THREE.CanvasTexture(c));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Draw a window: its light, how far it has filled, its number and what is left to pay. */
  private paint(p: Pane, w: WindowView): void {
    const g = p.canvas.getContext("2d")!, W = p.canvas.width, H = p.canvas.height, t = TONES[w.status];
    g.clearRect(0, 0, W, H);
    g.fillStyle = t.back; g.fillRect(0, 0, W, H);
    if (w.status === "paid" || w.status === "part") {
      const h = (H * w.fill) / 100;
      const grad = g.createLinearGradient(0, H - h, 0, H);
      grad.addColorStop(0, w.status === "paid" ? "#fff0c4" : "#ffc04d");
      grad.addColorStop(1, t.fill);
      g.fillStyle = grad; g.fillRect(0, H - h, W, h);
    }
    if (w.status === "vacant") {
      g.strokeStyle = "rgba(141,135,171,0.35)"; g.lineWidth = 4;
      for (let x = -H; x < W; x += 26) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + H, 0); g.stroke(); }
    }
    // glazing bars, the shade under the lintel, and one streak of sky on the glass
    g.fillStyle = "rgba(20,16,40,0.35)";
    g.fillRect(W / 2 - 2, 0, 4, H);
    const lintel = g.createLinearGradient(0, 0, 0, 26);
    lintel.addColorStop(0, "rgba(12,6,34,0.5)"); lintel.addColorStop(1, "rgba(12,6,34,0)");
    g.fillStyle = lintel; g.fillRect(0, 0, W, 26);
    const shine = g.createLinearGradient(0, 0, 90, 60);
    shine.addColorStop(0, "rgba(255,255,255,0.34)"); shine.addColorStop(1, "rgba(255,255,255,0.05)");
    g.fillStyle = shine; g.beginPath(); g.moveTo(0, 0); g.lineTo(84, 0); g.lineTo(0, 118); g.closePath(); g.fill();
    g.textAlign = "center"; g.textBaseline = "middle";
    const plate = (text: string, y: number, size: number) => {
      g.font = `700 ${size}px "Figtree Variable", "Segoe UI", sans-serif`;
      if (w.status === "part") { g.lineWidth = 7; g.strokeStyle = "rgba(35,22,4,0.85)"; g.lineJoin = "round"; g.strokeText(text, W / 2, y); }
      g.fillStyle = t.ink; g.fillText(text, W / 2, y);
    };
    plate(w.no, w.note ? 50 : H / 2 - 8, 62);
    if (w.note) plate(w.note, 105, 36);
    p.tex.needsUpdate = true;
  }

  private haloes(): void {
    const dark = this.phase === "night" || this.phase === "dusk";
    for (const p of this.panes.values()) p.halo.visible = dark && (p.status === "paid" || p.status === "part");
  }

  /* ---------- camera, input, drawing ---------- */

  /** Where the camera stands so the whole block fits, whatever the shape of the panel. */
  private home(): { pos: THREE.Vector3; target: THREE.Vector3 } {
    const target = new THREE.Vector3(0, HEIGHT * 0.5 + 0.55, 0);
    const v = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const h = Math.atan(Math.tan(v) * this.camera.aspect);
    const d = Math.max((WIDTH + CORE + 1.6) / 2 / Math.tan(h), (HEIGHT + 5.6) / 2 / Math.tan(v)) + FRONT;
    return { target, pos: new THREE.Vector3(Math.sin(0.3) * d, target.y + d * 0.1, Math.cos(0.3) * d) };
  }

  private flyTo(pos: THREE.Vector3, target: THREE.Vector3, ms: number): void {
    if (this.opt.calm) {
      this.camera.position.copy(pos); this.controls.target.copy(target); this.controls.update(); this.wake(100);
      return;
    }
    this.flight = { t0: performance.now(), ms, p0: this.camera.position.clone(), p1: pos, q0: this.controls.target.clone(), q1: target };
    this.wake(ms + 200);
  }

  private listen(cv: HTMLCanvasElement): void {
    const on = <K extends keyof HTMLElementEventMap>(t: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    if (this.opt.cinema) return;
    // The mouse wheel keeps scrolling the page; hold Ctrl to zoom the building.
    on(this.el, "wheel", (e) => { if (!e.ctrlKey) e.stopPropagation(); }, { capture: true });
    on(cv, "pointerdown", (e) => { this.down = { x: e.clientX, y: e.clientY }; this.flight = null; this.wake(300); });
    on(cv, "pointerup", (e) => {
      if (!this.down) return;
      const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
      this.down = null;
      if (moved > 7) return;
      const id = this.hit(e);
      if (id) this.opt.onPick(id);
    });
    on(cv, "pointercancel", () => { this.down = null; });
    on(cv, "pointermove", (e) => {
      if (e.pointerType !== "mouse" || this.down) return;
      const id = this.hit(e);
      cv.style.cursor = id ? "pointer" : "grab";
      const b = this.el.getBoundingClientRect();
      this.opt.onHover(id, e.clientX - b.left, e.clientY - b.top);
    });
    on(cv, "pointerleave", () => this.opt.onHover(null, 0, 0));
  }

  private ray = new THREE.Raycaster();
  private hit(e: PointerEvent): string | null {
    const b = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), this.camera);
    const h = this.ray.intersectObjects([...this.panes.values()].map((p) => p.mesh), false)[0];
    return (h?.object.userData.id as string) ?? null;
  }

  private resize(): void {
    const w = this.el.clientWidth, h = this.el.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const d = this.home().pos.distanceTo(this.home().target);
    this.controls.maxDistance = Math.max(46, d * 1.25);
    if (this.scene.fog instanceof THREE.Fog) { this.scene.fog.near = d + 12; this.scene.fog.far = d + 90; }
    if (!this.selected && this.last) { const s = this.home(); this.camera.position.copy(s.pos); this.controls.target.copy(s.target); this.flight = null; }
    this.renderer.shadowMap.needsUpdate = true;
    this.wake(200);
  }

  private wake(ms: number): void {
    this.awakeUntil = Math.max(this.awakeUntil, performance.now() + ms);
    if (!this.raf && !this.dead) { this.last = this.last || performance.now(); this.raf = requestAnimationFrame(this.tick); }
  }

  private slow = 0;
  private quality = 1;
  /** On a phone that can't keep up, draw fewer pixels rather than fewer frames. */
  private pace(ms: number): void {
    if (ms > 400) return; // back from a pause, not a slow frame
    this.slow = ms > 45 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow < 8 || this.quality <= 0.5) return;
    this.slow = 0;
    this.quality -= 0.25;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * this.quality);
  }

  private tick = (now: number): void => {
    this.raf = 0;
    if (this.dead) return;
    this.pace(now - this.last);
    const dt = Math.min(250, now - this.last); // slow phones still finish on time
    this.last = now;

    if (this.flight) {
      const f = this.flight, t = Math.min(1, Math.max(0, (now - f.t0) / f.ms)), k = ease(t);
      this.camera.position.lerpVectors(f.p0, f.p1, k);
      this.controls.target.lerpVectors(f.q0, f.q1, k);
      if (t >= 1) this.flight = null;
    } else if (this.opt.cinema && !this.opt.calm) {
      const h = this.home(), d = h.pos.distanceTo(h.target), a = Math.sin(now / 9000) * 0.62;
      this.camera.position.set(Math.sin(a) * d, h.target.y + d * (0.1 + 0.05 * Math.sin(now / 7000)), Math.cos(a) * d);
      this.controls.target.copy(h.target);
    }
    this.controls.update();

    let settling = false;
    for (const p of this.panes.values()) {
      if (p.wait > 0) { p.wait -= dt; settling = true; }
      else p.glow += (p.aim - p.glow) * Math.min(1, dt / 160);
      if (Math.abs(p.aim - p.glow) > 0.005) settling = true;
      const hot = p.hotUntil > now ? 0.5 + 0.5 * Math.sin((p.hotUntil - now) / 90) : 0;
      p.mesh.material.color.setScalar(p.glow * (1 + hot * 0.45));
      if (hot > 0) { p.halo.visible = true; (p.halo.material as THREE.SpriteMaterial).opacity = 0.5 + hot * 0.5; }
      else (p.halo.material as THREE.SpriteMaterial).opacity = 0.34 * p.glow * (p.status === "part" ? 0.6 : 1);
      if (p.hotUntil && p.hotUntil <= now) { p.hotUntil = 0; this.haloes(); }
    }
    this.floaters = this.floaters.filter((f) => {
      const t = (now - f.t0) / 2600;
      if (t >= 1) { this.scene.remove(f.s); f.s.material.map?.dispose(); f.s.material.dispose(); return false; }
      f.s.position.y += dt * 0.0006;
      f.s.material.opacity = t < 0.75 ? 1 : (1 - t) * 4;
      return true;
    });

    this.renderer.render(this.scene, this.camera);
    const busy = now < this.awakeUntil || settling || this.floaters.length > 0 || this.flight || (this.opt.cinema && !this.opt.calm);
    if (busy && this.onScreen && !document.hidden) this.raf = requestAnimationFrame(this.tick);
  };
}
