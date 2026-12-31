// Which street names to write, and where. Like a printed map that is reset at every scale: avenues from afar, then
// connecting streets, then every street. Pure: the scene says where a point falls on the screen and whether it is in
// sight, this file chooses, and scene/lettering.ts draws.
import type { Street } from './types.ts';

export type Pt = [number, number];
export type Box = [number, number, number, number];
export const RANK: Record<string, number> = { motorway: 0, trunk: 0, primary: 0, secondary: 0, tertiary: 1, residential: 2, unclassified: 2, living_street: 2, pedestrian: 3 };
/** By rank: pixels a metre must take before the name shows, and pixels between two writings of the same name. */
export const FROM = [0, 0.75, 1.25, 2.2], APART = [430, 380, 330, 330];

/** A street as one line, through every tile it crosses. */
export interface Chain { n: string; rank: number; p: Pt[]; /** metres from its start to each point */ at: number[] }
const spot = (x: number, y: number) => `${Math.round(x * 2)},${Math.round(y * 2)}`;

/** Join the pieces of each street end to end, always taking the straightest way on. */
export function chains(streets: Iterable<Street>): Chain[] {
  const byName = new Map<string, { rank: number; pieces: Pt[][] }>();
  for (const s of streets) {
    if (!s.n || !(s.c in RANK) || s.p.length < 4) continue;
    const o = byName.get(s.n) ?? { rank: 9, pieces: [] }; byName.set(s.n, o);
    o.rank = Math.min(o.rank, RANK[s.c]); o.pieces.push(Array.from({ length: s.p.length / 2 }, (_, i) => [s.p[i * 2], s.p[i * 2 + 1]] as Pt));
  }
  const out: Chain[] = [];
  for (const [n, { rank, pieces }] of byName) {
    const ends = new Map<string, number[]>(), used = new Set<number>();
    pieces.forEach((q, k) => { for (const e of [q[0], q[q.length - 1]]) { const key = spot(...e); ends.set(key, [...(ends.get(key) ?? []), k]); } });
    /** Lengthen a line from its last point. */
    const extend = (p: Pt[]) => {
      for (;;) {
        const [bx, by] = p[p.length - 1], [ax, ay] = p[p.length - 2], l = Math.hypot(bx - ax, by - ay) || 1; let best: Pt[] | null = null, k = -1, straight = 0.6;
        for (const i of ends.get(spot(bx, by)) ?? []) if (!used.has(i)) {
          const q = spot(...pieces[i][0]) === spot(bx, by) ? pieces[i] : [...pieces[i]].reverse(), dx = q[1][0] - q[0][0], dy = q[1][1] - q[0][1], c = ((bx - ax) * dx + (by - ay) * dy) / (l * (Math.hypot(dx, dy) || 1));
          if (c > straight) { straight = c; best = q; k = i; }
        }
        if (!best) return p; used.add(k); p.push(...best.slice(1));
      }
    };
    pieces.forEach((q, k) => {
      if (used.has(k)) return; used.add(k);
      const p = extend(extend([...q]).reverse()), at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      out.push({ n, rank, p, at });
    });
  }
  return out;
}
/** The point `s` metres along a chain. */
export function along(c: Chain, s: number): Pt {
  let a = 0, b = c.at.length - 1; if (s <= 0) return c.p[0]; if (s >= c.at[b]) return c.p[b];
  while (b - a > 1) { const m = (a + b) >> 1; if (c.at[m] <= s) a = m; else b = m; }
  const t = (s - c.at[a]) / (c.at[b] - c.at[a] || 1); return [c.p[a][0] + (c.p[b][0] - c.p[a][0]) * t, c.p[a][1] + (c.p[b][1] - c.p[a][1]) * t];
}

/** One written name: the stretch of street it lies on, in metres. */
export interface Name { n: string; rank: number; a: Pt; b: Pt; /** its middle, which stays put while the view moves */ x: number; y: number; w: number }
export interface View {
  /** metres to pixels */
  screen: (x: number, y: number) => Pt;
  /** is this bit of street in sight, or behind a building? */
  clear: (x: number, y: number) => boolean;
  /** pixels a metre takes at the middle of the view */
  scale: number;
  /** the screen a name may use, and the parts of it that controls cover: left, top, right, bottom */
  free: Box; covered?: Box[];
  /** pixels a name takes when written, and the height of its letters */
  width: (n: string, rank: number) => number; height: (rank: number) => number;
  /** the point looked at, and how far from it the city is drawn, in metres */
  focus: Pt; reach: number;
  /** a street that somebody is pointing at: it goes first, at any scale */
  first?: string | null; /** nothing is pointed at: `first` is only written first, the rest does not step back */ quiet?: boolean;
}
const STEP = 36;

/** Choose the names for a view. Names already written keep their place while it still works, so nothing jumps. */
export function layout(list: Chain[], view: View, before: Name[] = []): Name[] {
  const [x0, y0, x1, y1] = view.free, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  const found: { c: Chain; s: number; rank: number; kept: boolean; d: number }[] = [];
  const add = (c: Chain, s: number, rank: number, kept: boolean) => {
    const [x, y] = along(c, s); if (Math.hypot(x - view.focus[0], y - view.focus[1]) > view.reach) return;
    const [u, v] = view.screen(x, y); if (u > x0 && u < x1 && v > y0 && v < y1) found.push({ c, s, rank, kept, d: Math.hypot(u - mx, v - my) });
  };
  const was = new Map<string, Name[]>(); for (const o of before) was.set(o.n, [...(was.get(o.n) ?? []), o]);
  for (const c of list) {
    const rank = c.n === view.first ? -1 : c.rank; if (view.scale < (FROM[rank] ?? 0) * (was.has(c.n) ? 0.92 : 1)) continue;
    for (const o of was.get(c.n) ?? []) { const s = nearest(c, o.x, o.y); if (s !== null) add(c, s, rank, true); }
    const end = c.at[c.at.length - 1]; for (let s = end < STEP ? end / 2 : (end % STEP) / 2; s <= end; s += STEP) add(c, s, rank, false);
  }
  found.sort((a, b) => a.rank - b.rank || +b.kept - +a.kept || a.d - b.d);
  const out: Name[] = [], taken: { u: number; v: number; r: number }[] = [], where = new Map<string, Pt[]>();
  for (const { c, s, rank } of found) {
    const [x, y] = along(c, s), [u, v] = view.screen(x, y), apart = APART[Math.max(0, rank)];
    if (where.get(c.n)?.some(([p, q]) => Math.hypot(p - u, q - v) < apart)) continue;
    // how long the name is on this street, seen from here
    const w = view.width(c.n, c.rank), h = view.height(c.rank), p = along(c, s - 4), q = along(c, s + 4), [pu, pv] = view.screen(...p), [qu, qv] = view.screen(...q);
    const per = Math.hypot(qu - pu, qv - pv) / (Math.hypot(q[0] - p[0], q[1] - p[1]) || 1), half = w / 2 / (per || 1e-6), end = c.at[c.at.length - 1];
    if (s < half * 0.94 || end - s < half * 0.94) continue;
    const a = along(c, s - half), b = along(c, s + half), [au, av] = view.screen(...a), [bu, bv] = view.screen(...b);
    if (Math.min(au, bu) < x0 || Math.max(au, bu) > x1 || Math.min(av, bv) < y0 || Math.max(av, bv) > y1) continue;
    // straight enough: no bend moves the street from under its name
    const l = Math.hypot(bu - au, bv - av); if (l < w * 0.9) continue;
    if ([-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].some((t) => { const [m, n] = view.screen(...along(c, s + half * t)); return Math.abs((m - au) * (bv - av) - (n - av) * (bu - au)) / l > h * 0.4; })) continue;
    const n = Math.max(2, Math.ceil(w / h)), spots = Array.from({ length: n + 1 }, (_, i) => ({ u: au + ((bu - au) * i) / n, v: av + ((bv - av) * i) / n, r: h * 0.75 }));
    if (spots.some((k) => view.covered?.some(([l, t, r, b]) => k.u > l - 6 && k.u < r + 6 && k.v > t - 8 && k.v < b + 8))) continue;
    if (spots.some((k) => taken.some((t) => Math.hypot(t.u - k.u, t.v - k.v) < t.r + k.r))) continue;
    if ([-0.8, -0.4, 0, 0.4, 0.8].filter((t) => !view.clear(...along(c, s + half * t))).length > 1) continue;
    taken.push(...spots); where.set(c.n, [...(where.get(c.n) ?? []), [u, v]]); out.push({ n: c.n, rank: c.rank, a, b, x, y, w });
  }
  return out;
}
/** Metres along a chain to the point closest to x,y, or null when it does not pass there. */
function nearest(c: Chain, x: number, y: number): number | null {
  let best: number | null = null, d = 3;
  for (let i = 1; i < c.p.length; i++) {
    const [ax, ay] = c.p[i - 1], dx = c.p[i][0] - ax, dy = c.p[i][1] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), l = Math.hypot(x - ax - dx * k, y - ay - dy * k);
    if (l < d) { d = l; best = c.at[i - 1] + k * (c.at[i] - c.at[i - 1]); }
  }
  return best;
}
export const shortName = (n: string) => n.replace('Avenida', 'Av.').replace('Jirón', 'Jr.').replace(/^Calle /, 'Ca. ').replace(/^Pasaje /, 'Psje. ');
