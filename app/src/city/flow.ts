// Where trips go: from every building, by the shortest ways that the one-way signs allow, to an avenue; and back home in the evening.
// The same count runs on the homes of today and on what zoning would add. It covers homes and nothing else: no through traffic, shops, offices or deliveries. It stops at the avenue.
import type { Pt } from './draw.ts';
import { familyOf } from './looks.ts';
import { FLOOR, type Building, type Tile } from './types.ts';

/** Same constants as rules.json (impact): m² per home, and the share of a building that is homes and not stairs or lobby. */
export const HOME = 70, SALEABLE = 0.8;
/** Car trips per home in the rush hour, both ways: JICA 2012 for central Lima, ITE land use 221 (United States) as the ceiling. Nobody has published a count for homes in Lima, so every figure made from these two is a range. */
export const TRIPS: [number, number] = [0.18, 0.38];
const AVENUE = new Set(['motorway', 'trunk', 'primary', 'secondary']);
/** Roads that no home opens onto. The beach road runs at the foot of the cliff, close in plan to homes that cannot reach it. */
const SEALED = new Set(['motorway', 'trunk']);
const DRIVE = new Set([...AVENUE, 'tertiary', 'residential', 'living_street', 'unclassified', 'service']);

/** Homes that would fit in the floors zoning still allows. Half of them where shops and offices share the building. */
export function homesAdded(b: Building): number {
  const f = familyOf(b.zone);
  if (f !== 'low' && f !== 'mid' && f !== 'high' && f !== 'shops') return 0;
  return ((((b.allowed - b.h) / FLOOR) * b.area * SALEABLE) / HOME) * (f === 'shops' ? 0.5 : 1);
}

/** Homes in the floors that stand today, counted the same way: a building nobody has measured counts as two floors. */
export const homesToday = (b: Building) => homesAdded({ ...b, h: 0, allowed: b.h });
/** Floor area alone finds about twice the homes that the census has people for: many are larger than 70 m², and some buildings hold no homes. This is what one counted home is worth. */
export const occupied = (list: Building[], people: number, perHome = 3) => people / perHome / (list.reduce((a, b) => a + Math.max(0, homesToday(b)), 0) || 1);

/** Homes in a new building of so many floors on so much ground, where its zone lets people live. */
export function homesIn(area: number, floors: number, zone?: string): number { return homesAdded({ r: [], how: 0, h: 0, allowed: floors * FLOOR, area, zone }); }

/** Metres longer than the shortest way that a driver shrugs off. Longer ways out are used less and less. Our own guess: nobody has asked drivers here. */
const DETOUR = 60;
/** Nobody has published where trips from here end, so a quarter of them heads each way. */
const HEADINGS: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
/** A metre along an avenue costs a driver half of one along a side street. */
const FAST = 0.5;
export interface Step { v: number; w: number; n?: string }
/** Every corner a car can reach, with its ways out to an avenue (or, for `in`, the ways home from one) as the one-way signs allow. */
export interface Ways {
  X: number[]; Y: number[];
  /** the next corner on the shortest way; -1 on an avenue */ next: Int32Array;
  /** corners from the avenue outwards */ order: number[];
  /** street taken towards `next`; for a corner on an avenue, its name */ name: (string | undefined)[];
  /** the two corners of every leg, per tile and street */ legs: [number, number][][][];
  nearest: (x: number, y: number) => number;
  /** every step that gets closer to an avenue, and the share of drivers who take it */ steps: (u: number) => (Step & { share: number })[];
}
/** Drivers do not all judge a street alike: each round, a stretch of street looks up to 40 % longer or shorter than it is (Burrell's method). */
const MOOD = 0.4, ROUNDS = 3;
const mood = (n: string | undefined, x: number, y: number, round: number) => {
  let h = 2166136261 ^ (round * 7919); for (const c of `${n ?? ''}|${Math.floor(x / 300)}|${Math.floor(y / 300)}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519); return 1 + MOOD * (((h ^ (h >>> 13)) >>> 0) / 2 ** 31 - 1);
};
/** With a heading, the avenue that suits a trip that way is preferred over the nearest one. Round 0 takes every street at its true length. */
export function waysOut(tiles: Pick<Tile, 'streets'>[], way: 'out' | 'in' = 'out', heading: [number, number] | null = null, round = 0): Ways {
  // tiles cut streets at their edges on the same decimetre, so equal coordinates stitch them back together
  const ids = new Map<number, number>(), X: number[] = [], Y: number[] = [], to: Step[][] = [], from: Step[][] = [], avenue: number[] = [], name: (string | undefined)[] = [], doors = new Set<number>();
  const node = (x: number, y: number) => {
    const a = Math.round(x * 10), b = Math.round(y * 10), k = a * 2 ** 22 + b; let i = ids.get(k);
    if (i === undefined) for (let q = 0; q < 9 && i === undefined; q++) i = ids.get((a + (q % 3) - 1) * 2 ** 22 + b + Math.floor(q / 3) - 1);   // a cut can round to the next decimetre
    if (i === undefined) { ids.set(k, (i = X.length)); X.push(x); Y.push(y); to.push([]); from.push([]); }
    return i;
  };
  const link = (a: number, b: number, w: number, n?: string) => { if (to[a].some((s) => s.v === b)) return; to[a].push({ v: b, w, n }); from[b].push({ v: a, w, n }); };
  const legs = tiles.map((t) => t.streets.map((s) => {
    const o: [number, number][] = [];
    for (let i = 2; i < s.p.length; i += 2) {
      const a = node(s.p[i - 2], s.p[i - 1]), b = node(s.p[i], s.p[i + 1]); o.push([a, b]);
      if (a === b || !DRIVE.has(s.c)) continue;
      const w = Math.hypot(X[a] - X[b], Y[a] - Y[b]) * (s.c === 'service' ? 2 : 1) * (round ? mood(s.n, (X[a] + X[b]) / 2, (Y[a] + Y[b]) / 2, round) : 1);
      // going home is leaving with every sign turned round
      if (!s.o || way === 'out') link(a, b, w, s.n);
      if (!s.o || way === 'in') link(b, a, w, s.n);
      if (!SEALED.has(s.c)) { doors.add(a); doors.add(b); }
      if (AVENUE.has(s.c)) { avenue.push(a, b); name[a] ??= s.n; name[b] ??= s.n; }
    }
    return o;
  }));
  // one shortest-path tree grown from all avenues at once, against the traffic
  const n = X.length, D = new Float64Array(n).fill(Infinity), next = new Int32Array(n).fill(-1), order: number[] = [];
  const heap: [number, number][] = [];
  const push = (e: [number, number]) => { let i = heap.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => { const top = heap[0], e = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= e[0]) break; heap[i] = heap[c]; i = c; } heap[i] = e; } return top; };
  const fixed = new Uint8Array(n), ahead = (u: number) => (heading ? FAST * (X[u] * heading[0] + Y[u] * heading[1]) : 0);
  let far = 0; for (const a of avenue) far = Math.max(far, ahead(a));
  for (const a of new Set(avenue)) { fixed[a] = 1; D[a] = far - ahead(a); push([D[a], a]); }
  const done = new Uint8Array(n);
  while (heap.length) { const [d, u] = pop(); if (done[u]) continue; done[u] = 1; order.push(u); for (const { v, w, n: by } of from[u]) if (!fixed[v] && d + w < D[v]) { D[v] = d + w; next[v] = u; name[v] = by; push([D[v], v]); } }
  // the nearest corner to drive from, looked up on a 50 m grid
  const G = 50, bin = new Map<string, number[]>(), at = (x: number, y: number) => `${Math.floor(x / G)},${Math.floor(y / G)}`;
  for (const u of order) if (doors.has(u)) { const k = at(X[u], Y[u]); (bin.get(k) ?? bin.set(k, []).get(k)!).push(u); }
  const nearest = (x: number, y: number) => { let best = -1, bd = 200; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const u of bin.get(at(x + i * G, y + j * G)) ?? []) { const d = Math.hypot(X[u] - x, Y[u] - y); if (d < bd) { bd = d; best = u; } } return best; };
  const steps = (u: number) => {
    if (next[u] < 0) return [];
    const o = to[u].filter((s) => D[s.v] < D[u]).map((s) => ({ ...s, share: Math.exp((D[u] - s.w - D[s.v]) / DETOUR) })), all = o.reduce((a, s) => a + s.share, 0);
    for (const s of o) s.share /= all;
    return o;
  };
  return { X, Y, next, order, name, legs, nearest, steps };
}

/** What passes through every leg of every street, per tile (`load[tile][street][leg]`), when `start` leaves from each corner. */
export function pour(w: Ways, start: Float64Array): number[][][] {
  const at = Float64Array.from(start), N = w.X.length, leg = new Map<number, number>();
  for (let i = w.order.length - 1; i >= 0; i--) { const u = w.order[i]; if (!at[u]) continue; for (const s of w.steps(u)) { const q = at[u] * s.share; at[s.v] += q; leg.set(u * N + s.v, q); } }
  return w.legs.map((t) => t.map((s) => s.map(([a, b]) => (leg.get(a * N + b) ?? 0) + (leg.get(b * N + a) ?? 0))));
}
/** Homes that start from each corner. */
export function startsOf(w: Ways, tiles: Pick<Tile, 'buildings'>[], homes: (b: Building) => number): Float64Array {
  const o = new Float64Array(w.X.length);
  for (const t of tiles) for (const b of t.buildings) { const h = homes(b); if (!(h > 0)) continue; const at = w.nearest(b.r[0], b.r[1]); if (at >= 0) o[at] += h; }
  return o;
}
/** Every way out (or home) that is counted: each heading, a few rounds. */
export const allWays = (tiles: Pick<Tile, 'streets'>[], way: 'out' | 'in' = 'out'): Ways[] => Array.from({ length: ROUNDS }, (_, r) => HEADINGS.map((h) => waysOut(tiles, way, h, r + 1))).flat();
/** Homes behind every leg of every street, per tile: `load[tile][street][leg]`. */
export function streetLoads(tiles: Pick<Tile, 'streets' | 'buildings'>[], homes: (b: Building) => number = homesAdded, all: Ways[] = allWays(tiles)): number[][][] {
  const each = all.map((w) => pour(w, startsOf(w, tiles, homes)));
  return each[0].map((t, i) => t.map((s, j) => s.map((_, k) => Math.round(each.reduce((a, l) => a + l[i][j][k], 0) / each.length))));
}

export interface Route { /** corners from the door to the avenue */ p: Pt[]; metres: number; /** side streets on the way, in order */ streets: string[]; avenue?: string }
/** The way one address takes to its nearest avenue, on the same tree as the loads. */
export function routeFrom(w: Ways, x: number, y: number): Route | null {
  let u = w.nearest(x, y); if (u < 0) return null;
  const p: Pt[] = [[w.X[u], w.Y[u]]], streets: string[] = []; let metres = 0;
  while (w.next[u] >= 0) { const v = w.next[u], n = w.name[u]; if (n && !streets.includes(n)) streets.push(n); metres += Math.hypot(w.X[u] - w.X[v], w.Y[u] - w.Y[v]); p.push([w.X[v], w.Y[v]]); u = v; }
  return { p, metres, streets, avenue: w.name[u] };
}

/** Two figures at most: anything finer would promise more than a guess can hold. */
export const rough = (v: number) => { if (v < 10) return Math.round(v); const k = 10 ** (Math.floor(Math.log10(v)) - (v < 100 ? 0 : 1)); return Math.round(v / k) * k; };
/** Rush-hour cars that so many homes put on a street. */
export const carsOf = (homes: number): [number, number] => [rough(homes * TRIPS[0]), rough(homes * TRIPS[1])];
/** The same as people feel it at the kerb: minutes from one car to the next, at the most and at the least. Null when there is more than one a minute or hardly any. */
export const everyMinutes = (homes: number): [number, number] | null => { const [a, b] = [homes * TRIPS[1], homes * TRIPS[0]]; return a > 60 || b < 1 ? null : [Math.round(60 / a), Math.round(60 / b)]; };
