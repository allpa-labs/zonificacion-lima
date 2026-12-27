// Where the extra trips would go: from every building that may grow, by the shortest way, to the nearest avenue.
// The same count runs on the homes of today. It says which side streets carry more, relative to each other. It is not a traffic count and it stops at the avenue.
import type { Pt } from './draw.ts';
import { familyOf } from './looks.ts';
import { FLOOR, type Building, type Tile } from './types.ts';

/** Same constants as rules.json (impact): m² per home, and the share of a building that is homes and not stairs or lobby. */
export const HOME = 70, SALEABLE = 0.8;
/** Rush-hour car trips per home: JICA 2012 for central Lima, ITE land use 221 as the ceiling. */
export const TRIPS: [number, number] = [0.18, 0.38];
const AVENUE = new Set(['motorway', 'trunk', 'primary', 'secondary']);
const DRIVE = new Set([...AVENUE, 'tertiary', 'residential', 'living_street', 'unclassified', 'service']);

/** Homes that would fit in the floors zoning still allows. Half of them where shops and offices share the building. */
export function homesAdded(b: Building): number {
  const f = familyOf(b.zone);
  if (f !== 'low' && f !== 'mid' && f !== 'high' && f !== 'shops') return 0;
  return ((((b.allowed - b.h) / FLOOR) * b.area * SALEABLE) / HOME) * (f === 'shops' ? 0.5 : 1);
}

/** Homes in the floors that stand today, counted the same way: a building nobody has measured counts as two floors. */
export const homesToday = (b: Building) => homesAdded({ ...b, h: 0, allowed: b.h });

/** Homes in a new building of so many floors on so much ground, where its zone lets people live. */
export function homesIn(area: number, floors: number, zone?: string): number { return homesAdded({ r: [], how: 0, h: 0, allowed: floors * FLOOR, area, zone }); }

/** Every corner a car can reach, each pointing to the next one on its shortest way to an avenue. */
export interface Ways { X: number[]; Y: number[]; next: Int32Array; /** corners from the avenue outwards */ order: number[]; /** street taken towards `next`; for a corner on an avenue, its name */ name: (string | undefined)[]; /** the two corners of every leg, per tile and street */ legs: [number, number][][][]; nearest: (x: number, y: number) => number }
export function waysOut(tiles: Tile[]): Ways {
  // tiles cut streets at their edges on the same decimetre, so equal coordinates stitch them back together
  const ids = new Map<number, number>(), X: number[] = [], Y: number[] = [], adj: [number, number, string | undefined][][] = [], avenue: number[] = [], name: (string | undefined)[] = [];
  const node = (x: number, y: number) => {
    const k = Math.round(x * 5) * 2 ** 22 + Math.round(y * 5); let i = ids.get(k);
    if (i === undefined) { ids.set(k, (i = X.length)); X.push(x); Y.push(y); adj.push([]); }
    return i;
  };
  const legs = tiles.map((t) => t.streets.map((s) => {
    const o: [number, number][] = [];
    for (let i = 2; i < s.p.length; i += 2) {
      const a = node(s.p[i - 2], s.p[i - 1]), b = node(s.p[i], s.p[i + 1]); o.push([a, b]);
      if (a === b || !DRIVE.has(s.c)) continue;
      const w = Math.hypot(X[a] - X[b], Y[a] - Y[b]) * (s.c === 'service' ? 2 : 1); adj[a].push([b, w, s.n]); adj[b].push([a, w, s.n]);
      if (AVENUE.has(s.c)) { avenue.push(a, b); name[a] ??= s.n; name[b] ??= s.n; }
    }
    return o;
  }));
  // one shortest-path tree grown from all avenues at once
  const n = X.length, D = new Float64Array(n).fill(Infinity), next = new Int32Array(n).fill(-1), order: number[] = [];
  const heap: [number, number][] = [];
  const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  for (const a of new Set(avenue)) { D[a] = 0; push([0, a]); }
  const done = new Uint8Array(n);
  while (heap.length) { const [d, u] = pop(); if (done[u]) continue; done[u] = 1; order.push(u); for (const [v, w, by] of adj[u]) if (d + w < D[v]) { D[v] = d + w; next[v] = u; name[v] = by; push([D[v], v]); } }
  // the nearest corner to drive from, looked up on a 50 m grid
  const G = 50, bin = new Map<string, number[]>(), at = (x: number, y: number) => `${Math.floor(x / G)},${Math.floor(y / G)}`;
  for (const u of order) { const k = at(X[u], Y[u]); (bin.get(k) ?? bin.set(k, []).get(k)!).push(u); }
  const nearest = (x: number, y: number) => { let best = -1, bd = 200; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const u of bin.get(at(x + i * G, y + j * G)) ?? []) { const d = Math.hypot(X[u] - x, Y[u] - y); if (d < bd) { bd = d; best = u; } } return best; };
  return { X, Y, next, order, name, legs, nearest };
}

/** Homes behind every leg of every street, per tile: `load[tile][street][leg]`. */
export function streetLoads(tiles: Tile[], homes: (b: Building) => number = homesAdded): number[][][] {
  const { X, next, order, legs, nearest } = waysOut(tiles), flow = new Float64Array(X.length);
  for (const t of tiles) for (const b of t.buildings) { const h = homes(b); if (!(h > 0)) continue; const at = nearest(b.r[0], b.r[1]); if (at >= 0) flow[at] += h; }
  for (let i = order.length - 1; i >= 0; i--) { const u = order[i]; if (next[u] >= 0) flow[next[u]] += flow[u]; }
  return legs.map((t) => t.map((s) => s.map(([a, b]) => Math.round(next[a] === b ? flow[a] : next[b] === a ? flow[b] : 0))));
}

export interface Route { /** corners from the door to the avenue */ p: Pt[]; metres: number; /** side streets on the way, in order */ streets: string[]; avenue?: string }
/** The way one address takes to its nearest avenue, on the same tree as the loads. */
export function routeFrom(w: Ways, x: number, y: number): Route | null {
  let u = w.nearest(x, y); if (u < 0) return null;
  const p: Pt[] = [[w.X[u], w.Y[u]]], streets: string[] = []; let metres = 0;
  while (w.next[u] >= 0) { const v = w.next[u], n = w.name[u]; if (n && !streets.includes(n)) streets.push(n); metres += Math.hypot(w.X[u] - w.X[v], w.Y[u] - w.Y[v]); p.push([w.X[v], w.Y[v]]); u = v; }
  return { p, metres, streets, avenue: w.name[u] };
}
