// What is measured on a tile, and what one new building changes. Pure, shared by scripts/city-facts.ts and the page.
import { CELL, cellAt, inShape, raster, samplePoints, sunDay, sunHours, type Box, type Points, type Raster } from './light.ts';
import { centre, pairs, ringOf, signedArea } from './draw.ts';
import { CELLS, FLOOR, How, type Building, type RawFacts, type Shape, type Tile } from './types.ts';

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

/** One building that is not there: its outline, where its middle is, and its floors. */
export interface Proposal extends Shape { x: number; y: number; floors: number }
/** A building on any outline. The outline is a ring of corners in either direction. */
export function proposalOn(shape: Shape, floors: number): Proposal { const p = pairs(shape.r), [x, y] = centre(p); return { r: ringOf(p), i: shape.i, x, y, floors }; }
export const moved = (s: Shape, dx: number, dy: number): Shape => { const go = (r: number[]) => r.map((v, k) => v + (k % 2 ? dy : dx)); return { r: go(s.r), i: s.i?.map(go) }; };
/** Corners of a rectangle around x,y, turned by `rot` degrees. */
export function rectangle(x: number, y: number, w: number, d: number, rot = 0): number[] {
  const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180), a = w / 2, b = d / 2;
  return [[-a, -b], [a, -b], [a, b], [-a, b]].flatMap(([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}
const middleOf = (s: Shape) => centre(pairs(s.r));
/** m² of ground under a shape, without its courtyards. */
export const footprintArea = (s: Shape) => Math.abs(signedArea(pairs(s.r))) - (s.i ?? []).reduce((a, h) => a + Math.abs(signedArea(pairs(h))), 0);
/** Metres around a proposal that count as next to it, when heights are compared. */
export const BESIDE = 100;
export interface Beside { n: number; /** average floors, and how many are taller */ floors: number; taller: number }
/** The buildings of known height around a proposal, without the ones it replaces. */
export function besides(p: Proposal, near: Building[], replaced?: Set<number>): Beside {
  let n = 0, sum = 0, taller = 0;
  near.forEach((b, k) => { if (b.how === How.unknown || replaced?.has(k) || Math.abs(b.r[0] - p.x) > 200) return; const [x, y] = middleOf(b); if (Math.hypot(x - p.x, y - p.y) > BESIDE) return; n++; sum += b.h / FLOOR; if (b.h > p.floors * FLOOR + 0.5) taller++; });
  return { n, floors: n ? sum / n : 0, taller };
}
export interface Effect {
  /** hours lost on the worst wall of each building that loses at least one, by index into `near` */
  lost: Map<number, number>;
  /** buildings that make way for it */
  replaced: Set<number>;
  /** metres from its middle to the farthest wall that loses an hour */
  reach: number;
  /** share of the neighbours within BESIDE that keep their sun; null without neighbours */
  kept: number | null;
  /** share of today's sun that stays on streets and open ground within BESIDE; null where there is none */
  open: number | null;
}
/** Half the side of the measured square, in metres. An hour of shade falls about 3.2 times the height away; never less than a block around. */
const around = (half: number, h: number) => Math.max(220, half + 60 + 3.2 * h);
/** What one building does to its neighbours. About a tenth of a second in a dense block. */
export function effectOf(p: Proposal, near: Building[]): Effect {
  const [x0, y0, x1, y1] = bounds(p.r);
  const far = around(Math.max(x1 - p.x, p.x - x0, y1 - p.y, p.y - y0), p.floors * FLOOR), box: Box = { x0: p.x - far, y0: p.y - far, w: 2 * far, h: 2 * far };
  const hit = new Map<number, number>(), inside: [Building, number][] = [];
  near.forEach((b, k) => { const q = bounds(b.r); if (q[2] > box.x0 && q[0] < box.x0 + box.w && q[3] > box.y0 && q[1] < box.y0 + box.h) inside.push([b, k]); });
  for (let y = y0 + 0.5; y < y1; y++) for (let x = x0 + 0.5; x < x1; x++) if (inShape(p, x, y)) for (const [b, k] of inside) if (Math.abs(b.r[0] - x) < 200 && inShape(b, x, y)) hit.set(k, (hit.get(k) ?? 0) + 1);
  const replaced = new Set([...hit].filter(([k, n]) => n > 0.35 * near[k].area).map(([k]) => k));
  const all: (Shape & { h: number })[] = inside.map(([b]) => b), mine = { r: p.r, i: p.i, h: p.floors * FLOOR };
  const now = raster(box, all, (b) => b.h), then = raster(box, [...all, mine], (b, i) => (i < inside.length && replaced.has(inside[i][1]) ? 0 : b.h));
  const P = samplePoints({ x0: p.x - BESIDE, y0: p.y - BESIDE, w: 2 * BESIDE, h: 2 * BESIDE }, all), a = sunHours(now, P, DAY), z = sunHours(then, P, DAY), lost = new Map<number, number>();
  let reach = 0, was = 0, is = 0;
  for (let i = 0; i < P.ground; i++) { const c = cellAt(now, P.x[i], P.y[i]); if (now.H[c] > 0 || then.H[c] > 0 || Math.hypot(P.x[i] - p.x, P.y[i] - p.y) > BESIDE) continue; was += a[i]; is += z[i]; }
  for (let i = P.ground; i < P.n; i++) {
    const k = inside[P.own[i]][1], d = a[i] - z[i];
    if (d < 1 || replaced.has(k) || covered(P, i, now, then)) continue;
    lost.set(k, Math.max(d, lost.get(k) ?? 0)); reach = Math.max(reach, Math.hypot(P.x[i] - p.x, P.y[i] - p.y));
  }
  const next = inside.filter(([b, k]) => { const [x, y] = middleOf(b); return !replaced.has(k) && Math.hypot(x - p.x, y - p.y) <= BESIDE; });
  return { lost, replaced, reach, kept: next.length ? 1 - next.filter(([, k]) => lost.has(k)).length / next.length : null, open: was ? is / was : null };
}
