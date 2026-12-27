// Turns one tile into arrays the scene can draw. No WebGL here, so it can run in a worker and be tested in Node.
import { ShapeUtils, Vector2 } from 'three';
import { classOf, floorsOf, measured } from '../figures.ts';
import { FAMILIES, familyOf, type Look } from '../looks.ts';
import type { Building, Shape, Street, Tile } from '../types.ts';

const points = (r: number[]) => { const o: Vector2[] = []; for (let i = 0; i < r.length; i += 2) o.push(new Vector2(r[i], r[i + 1])); return o; };
/** Triangles of a shape with holes: vertices as x,y pairs and corner indices. */
export function fill(s: Shape): { v: Vector2[]; f: number[][] } {
  const outer = points(s.r), holes = (s.i ?? []).map(points);
  return { v: [outer, ...holes].flat(), f: ShapeUtils.triangulateShape(outer, holes) };
}

export interface Solids { position: number[]; aN: number[]; aH: number[]; aB: number[]; index: number[] }
export interface Lines { position: number[]; aH: number[]; aW: number[] }
export const emptySolids = (): Solids => ({ position: [], aN: [], aH: [], aB: [], index: [] });
export const emptyLines = (): Lines => ({ position: [], aH: [], aW: [] });

/** Walls, roof and corner lines of one prism. */
export function addPrism(o: Solids, l: Lines, s: Shape, h0: number, h1: number, tag: [number, number, number, number]) {
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => { o.position.push(x, y, z); o.aN.push(nx, ny, nz); o.aH.push(h0, h1); o.aB.push(...tag); };
  const line = (x: number, y: number, z: number, x1: number, y1: number, z1: number, w: number) => { l.position.push(x, y, z, x1, y1, z1); l.aH.push(h0, h1, h0, h1); l.aW.push(w, w); };
  for (const r of [s.r, ...(s.i ?? [])]) for (let n = r.length, i = 0; i < n; i += 2) {
    const x = r[i], y = r[i + 1], x1 = r[(i + 2) % n], y1 = r[(i + 3) % n], len = Math.hypot(x1 - x, y1 - y);
    if (len < 0.05) continue;
    const nx = (y1 - y) / len, ny = -(x1 - x) / len, b = o.position.length / 3;
    put(x, y, 0, nx, ny, 0); put(x1, y1, 0, nx, ny, 0); put(x1, y1, 1, nx, ny, 0); put(x, y, 1, nx, ny, 0);
    o.index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    line(x, y, 1, x1, y1, 1, 1); line(x, y, 0, x1, y1, 0, 0.6);
    const px = r[(i + n - 2) % n], py = r[(i + n - 1) % n], turn = Math.atan2(y1 - y, x1 - x) - Math.atan2(y - py, x - px);
    if (Math.abs(Math.sin(turn)) > 0.35) line(x, y, 0, x, y, 1, 0.8);
  }
  const { v, f } = fill(s), b = o.position.length / 3;
  for (const p of v) put(p.x, p.y, 1, 0, 0, 1);
  for (const t of f) o.index.push(b + t[0], b + t[1], b + t[2]);
}
/** One number per building: how its height is known, its zone family, and its height class today and once grown (7: none). */
export const tagOf = (b: Building) => b.how + 4 * (b.zone ? FAMILIES.indexOf(familyOf(b.zone)) : 7) + 32 * (measured(b) ? classOf(floorsOf(b.h)) : 7) + 256 * (measured(b) ? classOf(floorsOf(b.allowed)) : 7);
/** Losing five hours of sun is as dark as the scale goes. */
export const lossScale = (hours: number) => Math.min(1, hours / 5);
export function buildingArrays(list: Building[], hidden?: (k: number) => boolean, lost?: (k: number) => number) {
  const solids = emptySolids(), lines = emptyLines();
  list.forEach((b, k) => { if (!hidden?.(k)) addPrism(solids, lines, b, b.h, b.allowed, [tagOf(b), (b.sun?.now ?? 0) / 12, lossScale(lost ? lost(k) : (b.sun?.lost ?? 0)), 0]); });
  return { solids, lines };
}

export interface Flat { position: number[]; aC: number[]; index: number[] }
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
/** Blocks and green areas in the colours of a look. The streets are the paper left between the blocks. */
export function groundArrays(t: Tile, look: Look): Flat {
  const o: Flat = { position: [], aC: [], index: [] };
  const add = (s: Shape, hex: string) => { const { v, f } = fill(s), b = o.position.length / 3, c = rgb(hex); for (const p of v) { o.position.push(p.x, p.y, 0); o.aC.push(...c); } for (const q of f) o.index.push(b + q[0], b + q[1], b + q[2]); };
  for (const z of t.zones) add(z, look.blocks[familyOf(z.z)]);
  for (const g of t.greens) if (g.k !== 'plaza') add(g, look.green);
  return o;
}
const CAR = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'living_street', 'unclassified']);
/** Block outlines, and dashed street axes. `size` tells real edges from the cut where two tiles meet. */
export function planLines(t: Tile, size: number, axis: number): Lines {
  const l = emptyLines(), cut = (a: number, b: number) => Math.abs(a - b) < 0.06 && Math.abs(a / size - Math.round(a / size)) * size < 0.16;
  const add = (x: number, y: number, x1: number, y1: number, w: number) => { l.position.push(x, y, 0, x1, y1, 0); l.aH.push(0, 0, 0, 0); l.aW.push(w, w); };
  for (const z of [...t.zones, ...t.greens]) for (const r of [z.r, ...(z.i ?? [])]) for (let i = 0, n = r.length; i < n; i += 2) {
    const x = r[i], y = r[i + 1], x1 = r[(i + 2) % n], y1 = r[(i + 3) % n];
    if (!cut(x, x1) && !cut(y, y1)) add(x, y, x1, y1, 0.55);
  }
  if (axis) for (const s of t.streets) if (CAR.has(s.c)) {
    let at = 0; const on = 5, all = 8;
    for (let i = 2; i < s.p.length; i += 2) {
      const x = s.p[i - 2], y = s.p[i - 1], dx = s.p[i] - x, dy = s.p[i + 1] - y, len = Math.hypot(dx, dy);
      for (let q = -(at % all); q < len; q += all) { const a = Math.max(0, q), b = Math.min(len, q + on); if (b > a) add(x + (dx * a) / len, y + (dy * a) / len, x + (dx * b) / len, y + (dy * b) / len, axis); }
      at += len;
    }
  }
  return l;
}
/** Side streets as ribbons that widen with the homes added behind them. */
export function streamArrays(t: Tile, hex: string): Flat {
  const o: Flat = { position: [], aC: [], index: [] }, c = rgb(hex);
  for (const s of t.streets) s.load?.forEach((v, i) => {
    if (v < 3) return;
    const x = s.p[i * 2], y = s.p[i * 2 + 1], dx = s.p[i * 2 + 2] - x, dy = s.p[i * 2 + 3] - y, len = Math.hypot(dx, dy); if (len < 0.1) return;
    const w = 0.5 + Math.min(6, Math.sqrt(v) * 0.2), nx = (-dy / len) * w, ny = (dx / len) * w, ex = (dx / len) * w * 0.4, ey = (dy / len) * w * 0.4, b = o.position.length / 3;
    o.position.push(x + nx - ex, y + ny - ey, 0.2, x - nx - ex, y - ny - ey, 0.2, x + dx - nx + ex, y + dy - ny + ey, 0.2, x + dx + nx + ex, y + dy + ny + ey, 0.2);
    for (let q = 0; q < 4; q++) o.aC.push(...c); o.index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return o;
}
/** A way through the streets as one even band, with round-looking corners. */
export function wayArrays(p: [number, number][], hex: string, w = 1.5): Flat {
  const o: Flat = { position: [], aC: [], index: [] }, c = rgb(hex);
  const add = (pts: number[][]) => { const b = o.position.length / 3; for (const [x, y] of pts) { o.position.push(x, y, 0.25); o.aC.push(...c); } for (let i = 2; i < pts.length; i++) o.index.push(b, b + i - 1, b + i); };
  p.forEach(([x, y], i) => {
    add(Array.from({ length: 12 }, (_, k) => [x + w * Math.cos((k * Math.PI) / 6), y + w * Math.sin((k * Math.PI) / 6)]));
    const q = p[i + 1]; if (!q) return;
    const l = Math.hypot(q[0] - x, q[1] - y); if (l < 0.1) return; const nx = (-(q[1] - y) / l) * w, ny = ((q[0] - x) / l) * w;
    add([[x + nx, y + ny], [x - nx, y - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny]]);
  });
  return o;
}
/** The longest straight stretch of each named street in a tile: where its name can lie. */
export function nameSpots(streets: Street[]): { n: string; x: number; y: number; a: number; len: number }[] {
  const best = new Map<string, { n: string; x: number; y: number; a: number; len: number }>();
  for (const s of streets) if (s.n && CAR.has(s.c)) for (let i = 2; i < s.p.length; i += 2) {
    const dx = s.p[i] - s.p[i - 2], dy = s.p[i + 1] - s.p[i - 1], len = Math.hypot(dx, dy);
    if (len > (best.get(s.n)?.len ?? 30)) best.set(s.n, { n: s.n, x: s.p[i - 2] + dx / 2, y: s.p[i - 1] + dy / 2, a: Math.atan2(dy, dx), len });
  }
  return [...best.values()];
}
