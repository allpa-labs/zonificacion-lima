// The 3D neighbourhood. Streams tiles around the point it looks at and draws only when something changed: the frame
// loop runs while something moves and stops when the picture is still, so an idle page costs nothing.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { around, type Key } from '../grid.ts';
import { BESIDE, effectOf, under as beneath, volumes, type Effect, type Proposal } from '../facts.ts';
import { CLASSES, classOf, FAMILY_HUE } from '../figures.ts';
import { routeFrom, waysOut, type Route, type Ways } from '../flow.ts';
import { ruleOf } from '../block.ts';
import { cellAt, inShape as inside, raster, sunDir, type Raster } from '../light.ts';
import { FAMILIES, LOOKS, type Family, type Look } from '../looks.ts';
import { chains, type Box } from '../names.ts';
import type { CitySource } from '../source.ts';
import { CELLS, FLOOR, How, type Building, type CityIndex, type Tile } from '../types.ts';
import { addPrism, buildingArrays, emptyLines, emptySolids, groundArrays, planLines, streamArrays, wayArrays, type Flat, type Lines, type Solids } from './mesh.ts';
import { Lettering } from './lettering.ts';
import { pickAlong, walk } from './pick.ts';
import * as S from './shaders.ts';
import { qualityOf, thisDevice, type Quality } from './tier.ts';

export type Lens = 'none' | 'sun' | 'height' | 'streets';
/** What a reader points at, in the panel or in the model. */
export type Focus = { kind: 'family'; id: Family } | { kind: 'class'; id: number } | { kind: 'street'; id: string } | /** nothing of the city: only what is marked */ { kind: 'marked' };
interface Loaded { tile: Tile; group: THREE.Group; city: THREE.Mesh; edges: THREE.LineSegments; /** which building stands on each cell */ roofs: Raster }

const colour = (hex: string) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace);   // the page works in screen values
const geometry = (o: Record<string, number[]>, sizes: Record<string, number>, index?: number[]) => {
  const g = new THREE.BufferGeometry();
  for (const k in sizes) g.setAttribute(k, new THREE.Float32BufferAttribute(o[k], sizes[k]));
  if (index) g.setIndex(index);
  return g;
};
const solidGeometry = (s: Solids) => geometry(s as any, { position: 3, aN: 3, aH: 2, aB: 4 }, s.index);
const lineGeometry = (l: Lines) => geometry(l as any, { position: 3, aH: 2, aW: 1 });
/** What a new rule would add to today's: warmer than what is allowed, and not the red of a broken limit. */
const ADDED = '#c9702f';
const LENS_FOV = 8;
/** ms between shadow redraws while the model grows or a proposal is pulled: about 10 a second */
const SHADOW_EVERY = 100;   // a long lens: close to the parallel lines of an architect's axonometric

export class CityScene {
  readonly camera = new THREE.PerspectiveCamera(LENS_FOV, 1, 300, 16000);
  readonly controls: OrbitControls;
  index!: CityIndex;
  look: Look = LOOKS[0];
  lens: Lens = 'none';
  proposal: Proposal | null = null;
  effect: Effect | null = null;
  /** called after tiles arrive, the view moves or a proposal is measured */
  onChange: () => void = () => {};
  /** called after every drawn frame, so labels on the page can follow the model */
  onFrame: () => void = () => {};
  /** called when the browser takes the drawing away (a phone short of memory, a tab put aside) and when it gives it back */
  onLost: (lost: boolean) => void = () => {};

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private overlay = new THREE.Scene();
  private tiles = new Map<Key, Loaded | null>();
  private known = new Set<Key>();
  private source: CitySource;
  /** metres drawn around the point in view: more when seen from further away */
  private radius: number;
  private share: number;
  private target = 0;
  private lensTarget = 0;
  /** the picture is out of date. Setting it wakes the frame loop, so every reason to draw again goes through here. */
  private get dirty() { return this.stale; }
  private set dirty(v: boolean) { this.stale = v; if (v) this.wake(); }
  private stale = true;
  private relight = true;
  private stopped = false;
  private mine = new THREE.Group();
  private dots: THREE.Mesh | null = null;
  private U: Record<string, THREE.IUniform>;
  private M: Record<'solid' | 'ground' | 'line' | 'depth' | 'height' | 'mask' | 'profile' | 'dot' | 'stream' | 'count', THREE.ShaderMaterial>;
  private sunCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 4000);
  private topCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1000);
  private shadowRT: THREE.WebGLRenderTarget;
  private heightRT: THREE.WebGLRenderTarget;
  private maskRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private quad: THREE.Mesh;
  private quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  /** pixels, shadow size and passes for this device */
  readonly quality: Quality;
  constructor(canvas: HTMLCanvasElement, source: CitySource, opts: { /** 1 draws the full reach; phones ask for less */ share?: number; quality?: Quality } = {}) {
    this.source = source; this.share = opts.share ?? 1; this.radius = 1100 * this.share;
    const q = (this.quality = opts.quality ?? qualityOf(thisDevice()));
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q.antialias, preserveDrawingBuffer: false });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; this.renderer.autoClear = false;
    const px = Math.min(this.renderer.capabilities.maxTextureSize, q.shadow);
    const depth = new THREE.DepthTexture(px, px, THREE.UnsignedIntType);
    depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
    this.shadowRT = new THREE.WebGLRenderTarget(px, px, { depthTexture: depth });
    this.heightRT = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const v = <T,>(value: T) => ({ value });
    this.U = {
      uGrow: v(0), uSunView: v(new THREE.Matrix4()), uFocus: v(new THREE.Vector2()), uFade: v(new THREE.Vector2(this.radius * 0.8, this.radius * 0.98)), uOwn: v(0), uPlan: v(0), uTall: v(400), uDigits: v(null),
      uSun: v(new THREE.Vector3(0, 0, 1)), uShadowMap: v(depth), uTexel: v(1 / px), uHeights: v(this.heightRT.texture), uArea: v(new THREE.Vector4()),
      uPick: v(new THREE.Vector4()), uPickHue: v(new THREE.Color()), uPickRaw: v(new THREE.Color()), uRing: v(new THREE.Vector4(0, 0, 0, 0)), uLens: v(0), uLoss: v(0), uLimit: v(0), uMask: v(this.maskRT.texture), uPx: v(new THREE.Vector2()),
      ...Object.fromEntries(['uPaper', 'uInk', 'uShade', 'uAdded', 'uLost', 'uOver', 'uWall', 'uRoof'].map((k) => [k, v(new THREE.Color())])),
      ...Object.fromEntries(['uAo', 'uShadow', 'uHatch', 'uFloors', 'uEdges', 'uProfile'].map((k) => [k, v(0)])),
    };
    const mat = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.U, ...more });
    const over = { transparent: true, depthWrite: false } as const;
    this.M = {
      solid: mat(S.SOLID_VERT, S.SOLID_FRAG), ground: mat(S.GROUND_VERT, S.GROUND_FRAG, { depthWrite: false, depthTest: false }),
      line: mat(S.LINE_VERT, S.LINE_FRAG, over), depth: mat(S.DEPTH_VERT, S.DEPTH_FRAG, { side: THREE.DoubleSide, colorWrite: false }),
      height: mat(S.HEIGHT_VERT, S.HEIGHT_FRAG), mask: mat(S.MASK_VERT, S.MASK_FRAG),
      stream: mat(S.GROUND_VERT, S.PLAIN_FRAG, over),
      profile: mat(S.QUAD_VERT, S.PROFILE_FRAG, { ...over, depthTest: false }), dot: mat(S.DOT_VERT, S.DOT_FRAG, over), count: mat(S.COUNT_VERT, S.COUNT_FRAG, { ...over, depthTest: false }),
    };
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.M.profile); this.quad.frustumCulled = false; this.overlay.add(this.quad);
    this.scene.add(this.mine, this.marked, this.road);
    this.camera.up.set(0, 0, 1); this.topCam.up.set(0, 1, 0);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, screenSpacePanning: false, minDistance: 900, maxDistance: 8000, maxPolarAngle: 1.3, zoomToCursor: true });
    this.controls.addEventListener('change', () => { this.dirty = true; }); this.controls.addEventListener('start', this.wake);
    this.setLook(LOOKS[0].id); this.setSun(3, 21, 15.5);
    canvas.addEventListener('webglcontextlost', this.lose); canvas.addEventListener('webglcontextrestored', this.restore);
    if (typeof ResizeObserver !== 'undefined') (this.sized = new ResizeObserver(this.wake)).observe(canvas);
    addEventListener('resize', this.wake);   // also when the window moves to a screen with another pixel ratio
  }
  private sized: ResizeObserver | null = null;
  /* ---------- the frame loop ---------- */
  private running = false;
  private raf = 0;
  private ticked = -1e9;
  /** Ask for a frame. Cheap to call often: there is at most one waiting. */
  readonly wake = () => { if (!this.raf && this.running && !this.stopped && !this.lost) this.raf = requestAnimationFrame(this.tick); };
  private tick = (t: number) => {
    this.raf = 0; if (this.stopped || this.lost) return;
    // at most 60 frames a second: a 120 Hz screen would otherwise draw twice as often for the same motion
    if (t - this.ticked < 14) { this.wake(); return; }
    this.ticked = t;
    if (this.frame()) this.wake();
  };
  /** The browser can take the drawing away at any time. Wait for it to come back instead of drawing into nothing. */
  private lost = false;
  private lose = (e: Event) => { e.preventDefault(); this.lost = true; cancelAnimationFrame(this.raf); this.raf = 0; this.onLost(true); };
  /** three.js uploads everything again by itself; the shadows and heights are drawn again here. */
  private restore = () => { this.lost = false; this.relight = this.dirty = true; this.onLost(false); };

  async start(x: number, y: number) {
    this.index = await this.source.index();
    this.known = new Set(this.index.tiles.map(([i, j]) => `${i}_${j}` as Key));
    this.goTo(x, y, true);
    this.running = true; this.wake();
  }
  dispose() { this.stopped = true; cancelAnimationFrame(this.raf); this.sized?.disconnect(); removeEventListener('resize', this.wake); const el = this.renderer.domElement; el.removeEventListener('webglcontextlost', this.lose); el.removeEventListener('webglcontextrestored', this.restore); for (const k of [...this.tiles.keys()]) this.drop(k); this.controls.dispose(); this.renderer.dispose(); }

  /* ---------- what the page can set ---------- */
  goTo(x: number, y: number, reset = false) {
    const c = this.controls.target, off = reset ? new THREE.Vector3(-2300, -2350, 2250) : this.camera.position.clone().sub(c);
    c.set(x, y, 0); this.camera.position.copy(c).add(off); this.controls.update(); this.stream(); this.dirty = this.relight = true;
  }
  setLook(id: Look['id']) {
    const l = (this.look = LOOKS.find((q) => q.id === id)!), U = this.U;
    U.uPaper.value = colour(l.paper); U.uInk.value = colour(l.ink); U.uShade.value = colour(l.shade); U.uAdded.value = colour(l.added); U.uLost.value = colour(l.lost); U.uOver.value = colour(this.proposal?.block ? ADDED : l.over); U.uWall.value = colour(l.wall); U.uRoof.value = colour(l.roof);
    U.uAo.value = l.ao; U.uShadow.value = l.shadow; U.uHatch.value = l.hatch; U.uFloors.value = l.floors; U.uEdges.value = l.edges; U.uProfile.value = l.profile;
    this.renderer.setClearColor(U.uPaper.value, 1);
    for (const t of this.tiles.values()) if (t) this.dress(t);
    this.redot(); this.dirty = true;
  }
  /** 0 today, 1 every building at its zoning height. The model grows over about a second. */
  setTime(allowed: boolean, now = false) { this.target = allowed ? 1 : 0; this.aim(); this.redot(); if (now) { this.U.uLens.value = this.lensTarget; this.U.uGrow.value = this.target; this.relight = true; } this.dirty = true; }
  get grown(): number { return this.U.uGrow.value; }
  /** Hold the model anywhere between today and allowed, while a hand is on the control. */
  hold(v: number) { const was = !!this.target; this.target = this.U.uGrow.value = v; if (was !== !!v) { this.aim(); this.redot(); } this.rushed = performance.now(); this.relight = this.dirty = true; }
  /** When the model last grew or a proposal was last pulled. While that goes on, shadows follow at most every
   *  SHADOW_EVERY ms; once it rests they are drawn in full. Drawing them costs as much as the rest of the frame. */
  private rushed = -1e9;
  private litAt = -1e9;
  /** Pixels at the right that a panel covers: the model centres itself in what is left. */
  setInset(right: number) { this.inset = right; this.frameView(); }
  private inset = 0;
  private frameView() { const el = this.renderer.domElement, w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; this.camera.aspect = w / h; if (this.inset) this.camera.setViewOffset(w, h, this.inset / 2, 0, w, h); else this.camera.clearViewOffset(); this.camera.updateProjectionMatrix(); this.dirty = true; }
  /** Mark one building of the city in the accent colour. */
  select(b: Building | null) {
    for (const o of [...this.marked.children]) { (o as THREE.Mesh).geometry.dispose(); this.marked.remove(o); }
    if (b) {
      const s = emptySolids(), l = emptyLines(), n = b.r.length / 2; let cx = 0, cy = 0; for (let i = 0; i < b.r.length; i += 2) { cx += b.r[i] / n; cy += b.r[i + 1] / n; }
      const r = b.r.map((v, i) => { const c = i % 2 ? cy : cx; return c + (v - c) * 1.012; });   // a hair outside its own walls
      addPrism(s, l, { r, i: b.i }, b.h + 0.12, b.allowed + 0.12, [0, 0, 0, 1]);
      const m = new THREE.Mesh(solidGeometry(s), this.M.solid), e = new THREE.LineSegments(lineGeometry(l), this.M.line);
      m.name = 'solid'; m.renderOrder = 2; e.renderOrder = 3; m.frustumCulled = e.frustumCulled = false; this.marked.add(m, e); this.U.uLimit.value = 0;
    }
    this.dirty = true;   // it stands where the building stands: no shadow changes
  }
  /** Bring one zone family, height class or street forward, and let the rest step back. */
  focus(f: Focus | null) {
    this.picked = f ? 1 : 0; this.pointed = f?.kind === 'street' ? f.id : null; this.dirty = true; if (!f) return;
    const U = this.U, P = U.uPick.value as THREE.Vector4;
    for (const m of [...this.road.children]) { (m as THREE.Mesh).geometry.dispose(); this.road.remove(m); }
    if (f.kind === 'marked') { P.x = 1; P.y = -1; }
    else if (f.kind === 'family') { P.x = 1; P.y = FAMILIES.indexOf(f.id); U.uPickHue.value = colour(FAMILY_HUE[f.id]); U.uPickRaw.value = colour(this.look.blocks[f.id]); }
    else if (f.kind === 'class') { P.x = 2; P.y = f.id; U.uPickHue.value = colour(CLASSES[f.id].c); }
    else {
      P.x = 3; U.uPickHue.value = colour(this.look.added);
      for (const t of this.tiles.values()) if (t) for (const s of t.tile.streets) if (s.n === f.id) { const a = wayArrays(Array.from({ length: s.p.length / 2 }, (_, i) => [s.p[i * 2], s.p[i * 2 + 1]]), this.look.added, 4); const m = new THREE.Mesh(geometry(a as any, { position: 3, aC: 3 }, a.index), this.M.stream); m.renderOrder = 1.5; m.frustumCulled = false; this.road.add(m); }
    }
  }
  private picked = 0;
  private road = new THREE.Group();
  /** The named street closest to a point, within a few metres of its axis. */
  streetAt(x: number, y: number, within = 16): string | null {
    let best: string | null = null, d = within; const S = this.index.size;
    for (const t of this.tiles.values()) if (t && Math.abs((t.tile.x + 0.5) * S - x) < S && Math.abs((t.tile.y + 0.5) * S - y) < S) for (const s of t.tile.streets) if (s.n) for (let i = 2; i < s.p.length; i += 2) {
      const ax = s.p[i - 2], ay = s.p[i - 1], dx = s.p[i] - ax, dy = s.p[i + 1] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), l = Math.hypot(x - ax - dx * k, y - ay - dy * k); if (l < d) { d = l; best = s.n; }
    }
    return best;
  }
  private marked = new THREE.Group();
  setLens(l: Lens) { this.lens = l; this.aim(); this.redot(); this.dirty = true; }
  /** Lost sun is a comparison, so that lens only tints when there is something to compare with. */
  private aim() { this.lensTarget = (this.lens === 'sun' && (this.target || this.proposal)) || this.lens === 'streets' || this.lens === 'height' ? 1 : 0; this.U.uLoss.value = this.lens === 'sun' ? 1 : 0; this.encircle(); }
  /** How far the proposal reaches under each lens: the farthest wall that loses an hour of sun, the neighbours its height is compared with, or the way out to an avenue. */
  private encircle() {
    const p = this.proposal, R = this.U.uRing.value as THREE.Vector4; if (p) { if (R.w < 0.01) R.z = 0; R.x = p.x; R.y = p.y; }
    const way = p && this.lens === 'streets' ? this.route : null;
    const r = !p ? 0 : this.lens === 'sun' ? this.effect?.reach ?? 0 : this.lens === 'height' ? BESIDE : way ? Math.max(40, ...way.p.map(([x, y]) => Math.hypot(x - p.x, y - p.y) + 8)) : 0;
    this.circle = { r: r || R.z, on: r ? 1 : 0 }; this.dirty = true;
  }
  private circle = { r: 0, on: 0 };
  /** A point of the circle around the proposal, `turn` radians from the side closest to the reader. Null while there is none. */
  ringAt(turn = 0): [number, number] | null { const R = this.U.uRing.value as THREE.Vector4, a = this.controls.getAzimuthalAngle() + turn; return this.circle.on ? [R.x + Math.sin(a) * R.z, R.y - Math.cos(a) * R.z] : null; }
  /** The way from the proposal to its nearest avenue. Worked out when somebody asks. */
  get route(): Route | null { const p = this.proposal; if (!p) return null; return routeFrom((this.ways ??= waysOut(this.loaded())), p.x, p.y); }
  private ways: Ways | null = null;
  setSun(month: number, day: number, hour: number) { const d = sunDir(month, day, hour); d[2] = Math.max(0.08, d[2]); this.U.uSun.value.set(...d).normalize(); this.relight = this.dirty = true; }
  /** The proposal while it is being pulled: redrawn at once, its neighbours measured when it settles. */
  draft(p: Proposal) {
    const was = this.proposal; this.proposal = p; this.raise();
    const R = this.U.uRing.value as THREE.Vector4; R.x = p.x; R.y = p.y;
    if (was && this.lens === 'sun') this.circle.r *= p.floors / was.floors;   // a shadow is as long as its building is tall: close enough until it is measured
    this.rushed = performance.now(); this.relight = this.dirty = true;
  }
  get isPlan() { return this.plan; }
  setProposal(p: Proposal | null) {
    this.proposal = p; this.measure(); this.rebuild(); this.setLens(this.lens); this.relight = this.dirty = true; this.onChange();
  }

  /** The building or bare ground under a point of the screen, 0..1 from the top left. `every` walks every loaded
   *  building instead of only those along the ray: the same answer, slowly, for tests. */
  pick(u: number, v: number, every = false): { x: number; y: number; building: Building | null } | null {
    this.ray.setFromCamera(new THREE.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction, g = this.U.uGrow.value;
    return (every ? walk : pickAlong)(o, d, g, this.near());
  }
  private ray = new THREE.Raycaster();
  /** The ground under a point of the screen, whatever stands on it. */
  ground(u: number, v: number): [number, number] | null { const a = new THREE.Vector3(u * 2 - 1, 1 - v * 2, -1).unproject(this.camera), d = new THREE.Vector3(u * 2 - 1, 1 - v * 2, 1).unproject(this.camera).sub(a); if (d.z >= 0) return null; const t = -a.z / d.z; return [a.x + d.x * t, a.y + d.y * t]; }
  loaded(): Tile[] { return [...this.tiles.values()].flatMap((t) => (t ? [t.tile] : [])); }
  /** Every building loaded, tile by tile. Kept until a tile comes or goes: read it, do not change it. */
  near(): Building[] { if (!this.all) { this.all = []; for (const t of this.tiles.values()) if (t) this.all.push(...t.tile.buildings); } return this.all; }
  private all: Building[] | null = null;
  project(x: number, y: number, z: number): [number, number] { const v = new THREE.Vector3(x, y, z).project(this.camera); return [(v.x + 1) / 2, (1 - v.y) / 2]; }
  get ready() { return this.known.size > 0 && this.wanted().every((k) => this.tiles.has(k) && this.tiles.get(k) !== undefined); }

  /* ---------- tiles ---------- */
  private wanted() { const c = this.controls.target; return around(this.index, (k) => this.known.has(k), c.x, c.y, this.radius); }
  private pending = new Set<Key>();
  private stream() {
    const want = this.wanted(), keep = new Set(want);
    for (const k of this.tiles.keys()) if (!keep.has(k)) this.drop(k);
    for (const k of want) if (!this.tiles.has(k) && !this.pending.has(k)) {
      this.pending.add(k);
      this.source.tile(k).then((t) => { if (!this.stopped && this.wanted().includes(k)) this.add(k, t); }, (e) => console.warn(e)).finally(() => this.pending.delete(k));
    }
  }
  private add(k: Key, tile: Tile | null) {
    if (!tile) { this.tiles.set(k, null); return; }   // nothing there: `near` stays the same
    const { solids, lines } = buildingArrays(tile.buildings), group = new THREE.Group();
    const city = new THREE.Mesh(solidGeometry(solids), this.M.solid), edges = new THREE.LineSegments(lineGeometry(lines), this.M.line);
    city.name = 'solid'; city.renderOrder = 2; edges.renderOrder = 3; city.frustumCulled = edges.frustumCulled = false;
    group.add(city, edges); this.scene.add(group);
    const size = this.index.size, t: Loaded = { tile, group, city, edges, roofs: raster({ x0: tile.x * size, y0: tile.y * size, w: size, h: size }, tile.buildings, (b) => Math.max(b.h, b.allowed)) };
    this.tiles.set(k, t); this.dress(t); this.relabel = true; this.ways = null; this.all = null;
    if (this.proposal) { this.measure(); this.rebuild(); this.encircle(); }
    this.relight = this.dirty = true; this.onChange();
  }
  /** Tiles arrive in bursts: dots, names and floor counts are laid out once per frame, not once per tile. */
  private relabel = false;
  /** The parts of a tile that depend on the look. */
  private dress(t: Loaded) {
    for (const o of [...t.group.children]) if (o.userData.look) { t.group.remove(o); (o as THREE.Mesh).geometry.dispose(); }
    const flat = groundArrays(t.tile, this.look), g = new THREE.Mesh(geometry(flat as any, { position: 3, aC: 3 }, flat.index), this.M.ground);
    const plan = new THREE.LineSegments(lineGeometry(planLines(t.tile, this.index.size, this.look.axis)), this.M.line), n = t.tile.trees.length / 2;
    g.renderOrder = 0; plan.renderOrder = 1;
    const parts: THREE.Object3D[] = [g, plan];
    if (n && !this.look.flatTrees) {
      const o = emptySolids(), ball = new THREE.IcosahedronGeometry(1, 2), p = ball.attributes.position;
      const c = colour(this.look.tree), flatC: number[] = [];
      for (let i = 0; i < n; i++) { const r = 1.9 + ((i * 7) % 5) * 0.28; for (let q = 0; q < p.count; q++) { o.position.push(t.tile.trees[i * 2] + p.getX(q) * r, t.tile.trees[i * 2 + 1] + p.getY(q) * r, 3.4 + p.getZ(q) * r); flatC.push(c.r, c.g, c.b); } }
      const m = new THREE.Mesh(geometry({ position: o.position, aC: flatC }, { position: 3, aC: 3 }), this.treeMat()); m.renderOrder = 2; parts.push(m);
    }
    for (const o of parts) { o.userData.look = true; o.frustumCulled = false; t.group.add(o); }
  }
  private treeMaterial?: THREE.ShaderMaterial;
  private treeMat() { return (this.treeMaterial ??= new THREE.ShaderMaterial({ vertexShader: S.GROUND_VERT, fragmentShader: S.GROUND_FRAG, uniforms: this.U })); }
  private drop(k: Key) {
    const t = this.tiles.get(k); this.tiles.delete(k);
    if (!t) return;
    this.all = null;
    this.scene.remove(t.group); t.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); this.hits.delete(t); this.ways = null; this.relabel = this.relight = true;
  }

  /* ---------- a proposed building ---------- */
  private measure() { this.effect = this.proposal ? effectOf(this.proposal, this.near()) : null; }
  private hits = new Set<Loaded>();
  /** Redraw the tiles a proposal changes: the ones that lose sun or a building, and the ones it has just left. */
  private rebuild() {
    let at = 0; const again = new Set<Loaded>();
    for (const t of this.tiles.values()) if (t) {
      const n = t.tile.buildings.length, start = at; at += n;
      const hit = !!this.effect && Array.from({ length: n }, (_, k) => start + k).some((k) => this.effect!.lost.has(k) || this.effect!.replaced.has(k));
      if (hit || this.hits.has(t)) {
        const e = this.effect, { solids, lines } = buildingArrays(t.tile.buildings, e ? (k) => e.replaced.has(start + k) : undefined, e ? (k) => e.lost.get(start + k) ?? 0 : undefined);
        if (e) for (let q = 3; q < solids.aB.length; q += 4) solids.aB[q] = 0.3;
        t.city.geometry.dispose(); t.edges.geometry.dispose(); t.city.geometry = solidGeometry(solids); t.edges.geometry = lineGeometry(lines);
        if (hit) again.add(t);
      }
    }
    this.hits = again; this.U.uOwn.value = this.effect ? 1 : 0; this.raise();
  }
  private raise() {
    for (const o of [...this.mine.children]) { (o as THREE.Mesh).geometry.dispose(); this.mine.remove(o); }
    const p = this.proposal; if (!p) return;
    const s = emptySolids(), l = emptyLines();
    for (const v of volumes(p)) { const old = p.block && v.h > p.floors * FLOOR + 0.1; addPrism(s, l, v, v.h, v.h, [0, 0, 0, old ? 0.3 : 1]); }   // what already stands taller keeps its own colour
    const m = new THREE.Mesh(solidGeometry(s), this.M.solid), e = new THREE.LineSegments(lineGeometry(l), this.M.line);
    m.name = 'solid'; m.renderOrder = 2; e.renderOrder = 3; m.frustumCulled = e.frustumCulled = false; this.mine.add(m, e);
    this.U.uOver.value = colour(p.block ? ADDED : this.look.over);
    // above this height a volume shows in the second colour: over the zone's limit, or what a new rule adds to today's
    this.U.uLimit.value = (p.block ? ruleOf(p.block) ?? 0 : p.parts ? 0 : this.ruleAt(p.x, p.y)?.tm ?? 0) * FLOOR;
  }
  /** Redraw one building after its height changed: somebody counted its floors. */
  refresh(b: Building) {
    for (const t of this.tiles.values()) if (t?.tile.buildings.includes(b)) {
      const { solids, lines } = buildingArrays(t.tile.buildings), S = this.index.size; t.city.geometry.dispose(); t.edges.geometry.dispose(); t.city.geometry = solidGeometry(solids); t.edges.geometry = lineGeometry(lines);
      t.roofs = raster({ x0: t.tile.x * S, y0: t.tile.y * S, w: S, h: S }, t.tile.buildings, (k) => Math.max(k.h, k.allowed)); this.relabel = this.relight = this.dirty = true;
    }
    this.onChange();
  }
  /** Where the reader stands: distance in metres, tilt from straight down and turn, in degrees. */
  get stand() { const c = this.controls; return { x: c.target.x, y: c.target.y, distance: this.plan ? this.home.x : c.getDistance(), tilt: ((this.plan ? this.home.y : c.getPolarAngle()) * 180) / Math.PI, turn: ((this.plan ? this.home.z : c.getAzimuthalAngle()) * 180) / Math.PI }; }
  /** Go straight to a stand: a link opens where it was made. */
  standAt(x: number, y: number, distance: number, tilt: number, turn: number) {
    const off = new THREE.Vector3().setFromSphericalCoords(distance, Math.max(0.0005, (tilt * Math.PI) / 180), (turn * Math.PI) / 180);
    this.controls.target.set(x, y, 0); this.camera.position.set(x + off.x, y - off.z, off.y); this.controls.update(); this.stream(); this.dirty = this.relight = true;
  }
  /** The picture on the screen, names included, without what the panel covers. */
  picture(names: HTMLCanvasElement | null, wide = 1400): string {
    this.dirty = true; this.frame();   // read back in the same task it is drawn, before the browser clears it
    const c = this.renderer.domElement, w = Math.round(c.width * (1 - this.inset / (c.clientWidth || 1))), o = document.createElement('canvas'), k = Math.min(1, wide / w), g = o.getContext('2d')!;
    o.width = Math.round(w * k); o.height = Math.round(c.height * k); g.drawImage(c, 0, 0, w, c.height, 0, 0, o.width, o.height); if (names) g.drawImage(names, 0, 0, Math.round((names.width * w) / c.width), names.height, 0, 0, o.width, o.height);
    return o.toDataURL('image/jpeg', 0.9);
  }
  ruleAt(x: number, y: number) { for (const t of this.tiles.values()) if (t) for (const z of t.tile.zones) if (inside(z, x, y)) return { z: z.z, d: z.d, tb: z.tb, tm: Math.max(z.tm ?? 0, z.tb ?? 0) || undefined }; return null; }

  /* ---------- dots and names ---------- */
  private streams: THREE.Mesh[] = [];
  private restream() {
    for (const m of this.streams) { this.scene.remove(m); m.geometry.dispose(); }
    this.streams = [];
    if (this.lens !== 'streets') return;
    const lay = (a: Flat) => { if (!a.index.length) return; const m = new THREE.Mesh(geometry(a as any, { position: 3, aC: 3 }, a.index), this.M.stream); m.renderOrder = 1; m.frustumCulled = false; this.streams.push(m); this.scene.add(m); };
    if (this.proposal) { const w = this.route; if (w) lay(wayArrays(w.p, this.look.lost)); return; }
    for (const t of this.tiles.values()) if (t) lay(streamArrays(t.tile, this.look.lost, this.target ? 'added' : 'today'));
  }
  /** Trees as overlapping circles, and the lens as a lattice of dots. One instanced draw for both. */
  private redot() {
    this.restream();
    if (this.dots) { this.scene.remove(this.dots); this.dots.geometry.dispose(); this.dots = null; }
    const at: number[] = [], hue: number[] = [], soft: number[] = [], L = this.look, size = this.index?.size ?? 200;
    const put = (x: number, y: number, z: number, r: number, hex: THREE.Color, a: number, facing = 0) => { at.push(x, y, z, r); hue.push(hex.r, hex.g, hex.b); soft.push(a, facing); };
    const classes = CLASSES.map((c) => colour(c.c)), P = this.proposal, tree = colour(L.tree), lost = colour(L.lost), sunny = colour(L.sun);
    for (const t of this.tiles.values()) if (t) {
      const T = t.tile;
      if (L.flatTrees) for (let i = 0; i < T.trees.length; i += 2) { const r = 2.1 + ((i * 7) % 5) * 0.35; put(T.trees[i], T.trees[i + 1], 3.2, r, tree, 0.42); put(T.trees[i], T.trees[i + 1], 3.3, r * 0.36, tree, 0.85); }
      if ((this.lens !== 'sun' && this.lens !== 'height') || !T.facts) continue;
      const s = size / CELLS;
      T.facts.c.forEach(([f0, f1, , s0, s1], q) => {
        const x = (T.x * CELLS + (q % CELLS) + 0.5) * s, y = (T.y * CELLS + Math.floor(q / CELLS) + 0.5) * s;
        if (this.lens === 'height') { if (!f0 || (P && (Math.hypot(x - P.x, y - P.y) > BESIDE || beneath(P, x, y)))) return; const z = ((this.target ? Math.max(f0, f1) : f0) / 10) * FLOOR + 9; if (this.target && f1 > f0 + 5) put(x, y, z, Math.sqrt(f1 / 10) * 2.1, classes[classOf(f1 / 10)], 0.5, 1); put(x, y, z, Math.sqrt(f0 / 10) * 2.1, classes[classOf(f0 / 10)], 0.96, 1); }
        else if (!this.target && !this.proposal) { if (s0 >= 0) { put(x, y, 0.4, 1 + (s0 / 120) * 6.5, sunny, 0.4); put(x, y, 0.5, 1.1, sunny, 0.95); } }
        else if (this.target && s0 >= 0 && !this.proposal) { const d = Math.max(0, s0 - s1) / 10; if (d > 0.2) put(x, y, 0.4, 2 + Math.min(6, d) * 1.7, lost, 0.36); put(x, y, 0.5, 1.1, lost, 0.9); }
      });
    }
    if (!soft.length) return;
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2);
    g.index = base.index; g.setAttribute('position', base.attributes.position);
    g.setAttribute('aDot', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aHue', new THREE.InstancedBufferAttribute(new Float32Array(hue), 3)); g.setAttribute('aSoft', new THREE.InstancedBufferAttribute(new Float32Array(soft), 2));
    g.instanceCount = soft.length / 2;
    this.dots = new THREE.Mesh(g, this.M.dot); this.dots.frustumCulled = false; this.dots.renderOrder = 5; this.scene.add(this.dots);
  }
  private lettering: Lettering | null = null;
  private covered: Box[] = [];
  private pointed: string | null = null;
  /** Write street names on a canvas that lies over this one. */
  setNames(canvas: HTMLCanvasElement) { this.lettering = new Lettering(canvas); this.relabel = this.dirty = true; }
  /** The parts of the view that controls cover, in pixels. Names keep out of them. */
  setCovered(boxes: Box[]) { if (String(boxes) !== String(this.covered)) { this.covered = boxes; this.dirty = true; } }
  get names(): string[] { return this.lettering?.names ?? []; }
  /** Is this bit of street in sight, or does a building stand in front of it? */
  private clear = (x: number, y: number): boolean => {
    const c = this.camera.position, dx = c.x - x, dy = c.y - y, flat = Math.hypot(dx, dy), S = this.index.size, g = this.U.uGrow.value as number, p = this.proposal, most = 110, rise = c.z / (flat || 1e-6);
    for (let d = 0; ; d += 3) {
      const z = 1 + d * rise, u = x + (dx / flat) * d, v = y + (dy / flat) * d; if (z > most) return true;
      if (p && p.floors * FLOOR > z && beneath(p, u, v)) return false;
      const t = this.tiles.get(`${Math.floor(u / S)}_${Math.floor(v / S)}` as Key), k = t ? cellAt(t.roofs, u, v) : -1, b = k < 0 ? null : t!.tile.buildings[t!.roofs.id[k]];
      if (b && b.h + (b.allowed - b.h) * g > z) return false;
    }
  };
  private write(w: number, h: number, dpr: number, still: boolean) {
    const L = this.lettering; if (!L) return;
    const m = new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse).elements, c = this.controls.target;
    const screen = (x: number, y: number): [number, number] => { const q = m[3] * x + m[7] * y + m[15]; return [((m[0] * x + m[4] * y + m[12]) / q + 1) * 0.5 * w, (1 - (m[1] * x + m[5] * y + m[13]) / q) * 0.5 * h]; };
    const scale = h / (2 * this.controls.getDistance() * Math.tan((LENS_FOV * Math.PI) / 360));
    if (L.draw({ screen, clear: this.clear, scale, free: [8, 8, w - 8, h - 8], covered: this.covered, focus: [c.x, c.y], reach: this.radius * 0.85, first: this.pointed }, { w, h, dpr, ink: this.look.ink, paper: this.look.paper, still })) this.dirty = true;
  }

  /* ---------- drawing ---------- */
  /** The plan looks straight down with north up; the model comes back to where it was. */
  setPlan(on: boolean, at?: [number, number]) {
    if (on === this.plan) return; this.plan = on;
    const off = this.camera.position.clone().sub(this.controls.target), now = new THREE.Vector3(off.length(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle());
    if (on) this.home = now.clone();
    this.trip = { from: now, to: on ? new THREE.Vector3(Math.min(now.x, 3300), 0.0005, 0) : this.home, pan: this.controls.target.clone(), goal: at ? new THREE.Vector3(at[0], at[1], 0) : null, at: performance.now() };
    const c = this.controls; c.enabled = false; c.enableRotate = !on; c.mouseButtons.LEFT = on ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE; c.touches.ONE = on ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE; 
    this.dirty = true;
  }
  /** Turn around the point in view, or on the way to another, so a newcomer sees that it is a model. Any touch of theirs comes first. */
  turn(radians: number, to?: [number, number]) {
    if (this.plan || this.trip) return; const off = this.camera.position.clone().sub(this.controls.target), from = new THREE.Vector3(off.length(), this.controls.getPolarAngle(), this.controls.getAzimuthalAngle());
    this.trip = { from, to: from.clone().setZ(from.z + radians), pan: this.controls.target.clone(), goal: to ? new THREE.Vector3(to[0], to[1], 0) : null, at: performance.now(), free: true }; this.dirty = true;
    this.renderer.domElement.addEventListener('pointerdown', () => { if (this.trip?.free) this.trip = null; }, { once: true });
  }
  private plan = false;
  /** the reader asked for less motion; read once, and its answer follows the setting */
  private calm = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
  private home = new THREE.Vector3();
  private trip: { from: THREE.Vector3; to: THREE.Vector3; pan: THREE.Vector3; goal: THREE.Vector3 | null; at: number; /** slower, and the reader can interrupt it */ free?: boolean } | null = null;
  private step() {
    const f = this.trip; if (!f) return;
    const t = this.calm?.matches ? 1 : Math.min(1, (performance.now() - f.at) / (f.free ? 2600 : 1000)), e = t * t * (3 - 2 * t), v = f.from.clone().lerp(f.to, e), c = this.controls.target; if (f.goal) c.lerpVectors(f.pan, f.goal, e);
    this.camera.position.set(c.x + v.x * Math.sin(v.y) * Math.sin(v.z), c.y - v.x * Math.sin(v.y) * Math.cos(v.z), v.x * Math.cos(v.y)); this.dirty = true;
    if (t === 1) { this.trip = null; this.controls.enabled = true; }
  }
  private counts: THREE.Mesh | null = null;
  private recount() {
    if (this.counts) { this.scene.remove(this.counts); this.counts.geometry.dispose(); this.counts = null; }
    this.U.uDigits.value ??= digits();
    const at: number[] = [], info: number[] = [];
    for (const b of this.near()) if (b.area > 45) {
      const n = b.r.length / 2; let x = 0, y = 0; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / n; y += b.r[i + 1] / n; }
      if (!inside(b, x, y)) continue;   // an L or a courtyard: its middle is not its roof
      at.push(x, y, 0, Math.max(2.4, Math.min(8, Math.sqrt(b.area) * 0.26))); info.push(b.h, b.allowed, b.how === How.unknown ? 0 : 1);
    }
    if (!at.length) return;
    const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(2, 2); g.index = base.index; g.setAttribute('position', base.attributes.position);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aInfo', new THREE.InstancedBufferAttribute(new Float32Array(info), 3)); g.instanceCount = at.length / 4;
    this.counts = new THREE.Mesh(g, this.M.count); this.counts.frustumCulled = false; this.counts.renderOrder = 6; this.scene.add(this.counts);
  }

  private last = { x: 1e9, y: 1e9, t: 0 };
  /** Bring the picture up to date. True while something is still on its way (an easing, damping after a drag, a
   *  trip, names fading), so the loop asks for another frame. */
  frame(force = false): boolean {
    if (this.lost) return false;
    this.step(); const moved = this.controls.update();
    const el = this.renderer.domElement, w = el.clientWidth, h = el.clientHeight, dpr = Math.min(window.devicePixelRatio, this.quality.dpr), U = this.U, now = performance.now(), dt = Math.min(0.05, (now - this.last.t) / 1000); this.last.t = now;
    if (!w || !h) return false;   // no room yet: the ResizeObserver wakes the loop when there is
    if (el.width !== Math.round(w * dpr) || el.height !== Math.round(h * dpr)) { this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.frameView(); this.maskRT.setSize(Math.round(w * dpr), Math.round(h * dpr)); U.uPx.value.set(0.5 / w, 0.5 / h); U.uTall.value = h / 2; this.dirty = true; }
    const g = U.uGrow.value, still = !!this.calm?.matches;
    if (g !== this.target) { const q = still ? this.target : g + (this.target - g) * (1 - Math.exp(-dt * 5)); U.uGrow.value = Math.abs(q - this.target) < 0.002 ? this.target : q; if (U.uGrow.value !== this.target) this.rushed = now; this.relight = this.dirty = true; }
    const lens = U.uLens.value; if (lens !== this.lensTarget) { const q = still || force ? this.lensTarget : lens + (this.lensTarget - lens) * (1 - Math.exp(-dt * 6)); U.uLens.value = Math.abs(q - this.lensTarget) < 0.005 ? this.lensTarget : q; this.dirty = true; }
    const P = U.uPick.value as THREE.Vector4; if (P.z !== this.picked) { P.z = still || force ? this.picked : P.z + (this.picked - P.z) * (1 - Math.exp(-dt * 14)); if (Math.abs(P.z - this.picked) < 0.01) P.z = this.picked; this.road.visible = P.z > 0.3; this.dirty = true; }
    const R0 = U.uRing.value as THREE.Vector4, C = this.circle;
    if (R0.z !== C.r || R0.w !== C.on) { const k = still || force ? 1 : 1 - Math.exp(-dt * 5); R0.z += (C.r - R0.z) * k; R0.w += (C.on - R0.w) * k; if (Math.abs(C.r - R0.z) < 0.1) R0.z = C.r; if (Math.abs(C.on - R0.w) < 0.01) R0.w = C.on; this.dirty = true; }
    // shadows lag a little while the model grows or a proposal is pulled, and catch up once it rests
    const later = this.relight && !force && now - this.rushed < SHADOW_EVERY * 1.5 && now - this.litAt < SHADOW_EVERY;
    if (this.relight && !later) this.dirty = true;
    const more = later || moved || !!this.trip || U.uGrow.value !== this.target || U.uLens.value !== this.lensTarget || P.z !== this.picked || R0.z !== C.r || R0.w !== C.on;
    if (!this.dirty && !force) return more;
    this.stale = false;
    if (this.relabel) { this.relabel = false; if (this.lettering) this.lettering.list = chains(this.loaded().flatMap((t) => t.streets)); this.redot(); this.recount(); }
    const c = this.controls.target; c.z = 0; U.uFocus.value.set(c.x, c.y);
    U.uPlan.value = 1 - THREE.MathUtils.smoothstep(this.controls.getPolarAngle(), 0.02, 0.35);
    const reach = Math.round(THREE.MathUtils.clamp(this.controls.getDistance() * 0.29, 900, 1700) / 100) * 100 * this.share;
    if (reach !== this.radius) { this.radius = reach; U.uFade.value.set(reach * 0.8, reach * 0.98); this.last.x = 1e9; }
    if (Math.hypot(c.x - this.last.x, c.y - this.last.y) > 30) { this.last.x = c.x; this.last.y = c.y; this.stream(); this.relight = true; this.onChange(); }
    const R = this.renderer;
    if (this.relight && !later) {
      this.relight = false; this.litAt = now;
      const r = this.radius + 60, s = U.uSun.value as THREE.Vector3, sc = this.sunCam;
      Object.assign(sc, { left: -r, right: r, top: r, bottom: -r }); sc.position.set(c.x, c.y, 0).addScaledVector(s, 1800); sc.up.set(0, 0, 1); sc.lookAt(c.x, c.y, 0); sc.updateProjectionMatrix(); sc.updateMatrixWorld();
      U.uSunView.value.multiplyMatrices(sc.projectionMatrix, sc.matrixWorldInverse);
      this.solidsOnly(this.M.depth, sc, this.shadowRT);
      const tc = this.topCam; Object.assign(tc, { left: -r, right: r, top: r, bottom: -r }); tc.position.set(c.x, c.y, 500); tc.lookAt(c.x, c.y, 0); tc.updateProjectionMatrix(); tc.updateMatrixWorld();
      U.uArea.value.set(c.x - r, c.y - r, 2 * r, 2 * r);
      this.solidsOnly(this.M.height, tc, this.heightRT);
    }
    const outline = this.look.profile > 0 && this.quality.profile;
    if (outline) this.solidsOnly(this.M.mask, this.camera, this.maskRT);
    R.setRenderTarget(null); R.clear(); R.render(this.scene, this.camera);
    if (outline) R.render(this.overlay, this.quadCam);
    this.write(w, h, Math.min(window.devicePixelRatio, 2), still || force);   // names stay sharp: a flat canvas is cheap
    this.onFrame();
    return more || this.dirty;
  }
  private solidsOnly(m: THREE.ShaderMaterial, cam: THREE.Camera, to: THREE.WebGLRenderTarget) {
    const hid: THREE.Object3D[] = [];
    this.scene.traverse((o) => { if ((o as any).isMesh || (o as any).isLineSegments) if (o.name !== 'solid' && o.visible) { o.visible = false; hid.push(o); } });
    this.scene.overrideMaterial = m; this.renderer.setRenderTarget(to); this.renderer.setClearColor(0, 0); this.renderer.clear(); this.renderer.render(this.scene, cam);
    this.scene.overrideMaterial = null; this.renderer.setRenderTarget(null); this.renderer.setClearColor(this.U.uPaper.value, 1);
    for (const o of hid) o.visible = true;
  }
}

/** The numbers 1 to 40 on one sheet, eight to a row. */
function digits(): THREE.Texture {
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = 1024; c.height = 640;
  x.font = `600 74px ${getComputedStyle(document.body).fontFamily}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let i = 0; i < 40; i++) x.fillText(String(i + 1), (i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 68);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
