// What is measured on a tile, and what one new building changes. Pure, shared by scripts/city-facts.ts and the page.
import { CELL, cellAt, inShape, raster, samplePoints, sunDay, sunHours, type Box, type Points, type Raster } from './light.ts';
import { CELLS, FLOOR, type Building, type RawFacts, type Shape, type Tile } from './types.ts';

/** The equinox stands for the year: neither the best nor the worst day. */
const DAY = sunDay(3, 21);
const tenths = (v: number) => Math.round(v * 10);
const bounds = (r: number[]) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]); } return [x0, y0, x1, y1]; };

/** A wall that a taller neighbour now touches is a party wall, not a dark room: leave it out. */
const covered = (P: Points, i: number, now: Raster, then: Raster) => { const c = cellAt(now, P.x[i], P.y[i]); return c >= 0 && then.H[c] > P.z[i] + 0.3 && now.H[c] <= P.z[i] + 0.3; };

/** Facts for one tile. `near` holds the tile's own neighbours too: their shadows fall on it. */
export function measureTile(tile: Tile, near: Building[], size: number): Omit<RawFacts, 'r'> {
  const ground: Box = { x0: tile.x * size, y0: tile.y * size, w: size, h: size };
  const wide: Box = { x0: ground.x0 - size, y0: ground.y0 - size, w: 3 * size, h: 3 * size };
  const now = raster(wide, near, (b) => b.h), then = raster(wide, near, (b) => b.allowed);
  const P = samplePoints(ground, tile.buildings), a = sunHours(now, P, DAY), z = sunHours(then, P, DAY);
  const b = tile.buildings.map(() => ({ n: 0, a: 0, z: 0, lost: 0 }));
  for (let i = P.ground; i < P.n; i++) {
    if (covered(P, i, now, then)) continue;
    const o = b[P.own[i]]; o.n++; o.a += a[i]; o.z += z[i]; o.lost = Math.max(o.lost, a[i] - z[i]);
  }
  const side = size / CELLS, cells = Array.from({ length: CELLS * CELLS }, () => ({ n: 0, built: 0, f0: 0, f1: 0, open: 0, s0: 0, s1: 0 }));
  const cell = (x: number, y: number) => cells[Math.min(CELLS - 1, Math.floor((y - ground.y0) / side)) * CELLS + Math.min(CELLS - 1, Math.floor((x - ground.x0) / side))];
  for (let y = ground.y0 + CELL / 2; y < ground.y0 + size; y += CELL) for (let x = ground.x0 + CELL / 2; x < ground.x0 + size; x += CELL) {
    const c = cell(x, y), k = cellAt(now, x, y);
    c.n++; if (now.H[k] > 0) { c.built++; c.f0 += now.H[k] / FLOOR; c.f1 += then.H[k] / FLOOR; }
  }
  for (let i = 0; i < P.ground; i++) if (now.H[cellAt(now, P.x[i], P.y[i])] === 0) { const c = cell(P.x[i], P.y[i]); c.open++; c.s0 += a[i]; c.s1 += z[i]; }
  return {
    b: b.map((o) => (o.n ? [tenths(o.a / o.n), tenths(o.z / o.n), tenths(o.lost)] : [0, 0, 0])),
    c: cells.map((c) => [c.built ? tenths(c.f0 / c.built) : 0, c.built ? tenths(c.f1 / c.built) : 0, Math.round((100 * c.built) / c.n), c.open ? tenths(c.s0 / c.open) : -1, c.open ? tenths(c.s1 / c.open) : -1]),
  };
}

export interface Proposal { x: number; y: number; floors: number; w: number; d: number; rot: number }
/** Corners, counter-clockwise from the south-west one before turning. */
export function footprint(p: Proposal): number[] {
  const c = Math.cos((p.rot * Math.PI) / 180), s = Math.sin((p.rot * Math.PI) / 180), a = p.w / 2, b = p.d / 2;
  return [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([x, y]) => [p.x + x * c - y * s, p.y + x * s + y * c]);
}
export interface Effect {
  /** hours lost on the worst wall of each building that loses at least one, by index into `near` */
  lost: Map<number, number>;
  /** buildings that make way for it */
  replaced: Set<number>;
}
const REACH = 220;   // m: how far the measured area goes around a proposal
/** What one building does to its neighbours. About a tenth of a second in a dense block. */
export function effectOf(p: Proposal, near: Building[]): Effect {
  const r = footprint(p), [x0, y0, x1, y1] = bounds(r), shape: Shape = { r };
  const box: Box = { x0: p.x - REACH, y0: p.y - REACH, w: 2 * REACH, h: 2 * REACH };
  const hit = new Map<number, number>(), inside: [Building, number][] = [];
  near.forEach((b, k) => { const q = bounds(b.r); if (q[2] > box.x0 && q[0] < box.x0 + box.w && q[3] > box.y0 && q[1] < box.y0 + box.h) inside.push([b, k]); });
  for (let y = y0 + 0.5; y < y1; y++) for (let x = x0 + 0.5; x < x1; x++) if (inShape(shape, x, y)) for (const [b, k] of inside) if (Math.abs(b.r[0] - x) < 200 && inShape(b, x, y)) hit.set(k, (hit.get(k) ?? 0) + 1);
  const replaced = new Set([...hit].filter(([k, n]) => n > 0.35 * near[k].area).map(([k]) => k));
  const all: (Shape & { h: number })[] = inside.map(([b]) => b), mine = { r, h: p.floors * FLOOR };
  const now = raster(box, all, (b) => b.h), then = raster(box, [...all, mine], (b, i) => (i < inside.length && replaced.has(inside[i][1]) ? 0 : b.h));
  const P = samplePoints({ ...box, w: 0, h: 0 }, all), a = sunHours(now, P, DAY), z = sunHours(then, P, DAY), lost = new Map<number, number>();
  for (let i = 0; i < P.n; i++) {
    const k = inside[P.own[i]][1], d = a[i] - z[i];
    if (d >= 1 && d > (lost.get(k) ?? 0) && !replaced.has(k) && !covered(P, i, now, then)) lost.set(k, d);
  }
  return { lost, replaced };
}
