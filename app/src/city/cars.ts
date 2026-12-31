// Cars that move. Pure: no WebGL, no clock of its own, so the main map and the 3D view share it and Node can test it.
//   Side streets: one car for each one the model expects, from a home to an avenue in the morning and back in the evening.
//   Avenues: a drawing of how they run, not a count. Cars follow each other (Intelligent Driver Model, Treiber 2000) and stop
//   at lights; how full they are is set so that they go about as slowly as has been measured on Javier Prado.
import type { Pt } from './draw.ts';
import { TRIPS, waysOut, type Ways } from './flow.ts';
import { THROUGH } from './roads.ts';
import type { Street } from './types.ts';

export const Kind = { car: 0, taxi: 1, combi: 2, bus: 3, truck: 4, /** from a home of today */ home: 5, /** from a home that zoning would add */ added: 6 } as const;
/** Length and width in metres, by kind. */
export const SIZE: [number, number][] = [[4.4, 1.8], [4.3, 1.8], [5.4, 2], [9.5, 2.5], [7.5, 2.4], [4.4, 1.8], [4.4, 1.8]];
/** Share of each kind on Lima's main roads: JICA, survey of 2004, the last one we found. Shared taxis count as combis; mototaxis do not circulate here. */
const MIX: [number, number][] = [[Kind.car, 0.4], [Kind.taxi, 0.28], [Kind.combi, 0.155], [Kind.bus, 0.13], [Kind.truck, 0.035]];
/** Cars per kilometre of lane, and lanes each way. Jammed is about 130. */
const FULL: Record<string, [density: number, lanes: number]> = { motorway: [38, 3], trunk: [16, 2], primary: [36, 3], secondary: [28, 2] };
const LANE = 3.1, CYCLE = 100, SIDE = 5.6 /* m/s, 20 km/h */;

/** A street in metres; `load` and `extra` are homes per leg, today and added. */
export type CarStreet = Pick<Street, 'c' | 'n' | 'o' | 'p'> & { load?: number[]; extra?: number[] };
interface Line { x: Float64Array; y: Float64Array; at: Float64Array; len: number; lights: { at: number; shift: number; /** seconds of green, and when it starts */ from: number; green: number }[] }
interface Lane { name?: string; line: Line; off: number; right: boolean; n: number; s: Float64Array; v: Float64Array; kind: Uint8Array; hold: Float32Array; seg: Uint16Array }
interface Trip { p: Pt[]; i: number; d: number; wait: number; kind: number }

function dice(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
const keyAt = (x: number, y: number) => `${Math.round(x * 10)},${Math.round(y * 10)}`;

export class Cars {
  /** x, y, heading in radians and kind of every car, four numbers each; the first `count` are in use */
  data = new Float32Array(0); count = 0;
  private lanes: Lane[] = [];
  private trips: Trip[] = [];
  private t = 0;
  private rnd: () => number;
  private ways: Ways | null = null;
  private sources: { u: number; upTo: number; extra: number }[] = [];
  private rate = 0;
  private load = new Map<number, number>();
  private way: 'out' | 'in';

  constructor(streets: CarStreet[], way: 'out' | 'in' = 'out', opts: { seed?: number; /** share of the avenue cars to draw */ share?: number; /** half seconds to play before anybody looks: start in the middle of the rush, not with an empty city */ warm?: number; /** a new building: its door and its homes */ from?: { x: number; y: number; homes: number } } = {}) {
    this.way = way; this.rnd = dice(opts.seed ?? 7);
    this.avenues(streets, opts.share ?? 1); this.homes(streets, opts.from);
    for (let i = 0; i < (opts.warm ?? 180); i++) this.advance(0.5);
    this.place();
  }

  /* ---------- avenues ---------- */
  private avenues(streets: CarStreet[], share: number) {
    const parts = streets.filter((s) => THROUGH.has(s.c)).flatMap((s) => { const p: Pt[] = []; for (let i = 0; i < s.p.length; i += 2) p.push([s.p[i], s.p[i + 1]]); return s.o ? [{ s, p, two: false }] : [{ s, p, two: true }, { s, p: [...p].reverse(), two: true }]; }).filter((q) => q.p.length > 1);
    const starts = new Map<string, number[]>(), used = new Uint8Array(parts.length), heading = (a: Pt, b: Pt) => Math.atan2(b[1] - a[1], b[0] - a[0]);
    parts.forEach((q, i) => { const k = keyAt(...q.p[0]); (starts.get(k) ?? starts.set(k, []).get(k)!).push(i); });
    const follows = (i: number) => { const q = parts[i], z = q.p.length, h = heading(q.p[z - 2], q.p[z - 1]); return (starts.get(keyAt(...q.p[z - 1])) ?? []).filter((j) => j !== i && parts[j].s.n === q.s.n && parts[j].two === q.two && Math.cos(heading(parts[j].p[0], parts[j].p[1]) - h) > 0.6); };
    const led = new Set(parts.flatMap((_, i) => follows(i)));
    // where another street big enough for a light meets this one
    const meets = new Map<string, Set<string>>();
    for (const s of streets) if (s.c !== 'motorway' && s.c !== 'trunk' && (THROUGH.has(s.c) || s.c === 'tertiary') && s.n) for (let i = 0; i < s.p.length; i += 2) { const k = keyAt(s.p[i], s.p[i + 1]); (meets.get(k) ?? meets.set(k, new Set()).get(k)!).add(s.n); }
    const corners: { x: number; y: number; h: number; shift: number; green: number }[] = [], rank = (i: number) => (parts[i].s.c === 'primary' ? 0 : 2) + (led.has(i) ? 1 : 0);
    for (const from of [...parts.keys()].sort((a, b) => rank(a) - rank(b))) {
      if (used[from]) continue;
      const p: Pt[] = [...parts[from].p], { s, two } = parts[from]; used[from] = 1;
      for (let i = from; ;) { const j = follows(i).find((q) => !used[q]); if (j === undefined) break; used[j] = 1; p.push(...parts[j].p.slice(1)); i = j; }
      const line = measure(p); if (line.len < 60) continue;
      if (s.c !== 'motorway' && s.c !== 'trunk') p.forEach((q, i) => {
        if (!i || i === p.length - 1 || (meets.get(keyAt(...q))?.size ?? 0) < 2 || line.at[i] - (line.lights.at(-1)?.at ?? -90) < 60) return;
        const h = heading(p[i - 1], q); let c = corners.find((k) => Math.hypot(k.x - q[0], k.y - q[1]) < 45);
        if (!c) corners.push((c = { x: q[0], y: q[1], h, shift: this.rnd() * CYCLE, green: CYCLE * (s.c === 'primary' ? 0.6 : 0.46) }));   // the largest avenue comes first and keeps the longer green
        const mine = Math.abs(Math.cos(h - c.h)) > 0.7;
        line.lights.push({ at: Math.max(1, line.at[i] - 9), shift: c.shift, from: mine ? 0 : c.green + 4, green: mine ? c.green : CYCLE - c.green - 8 });
      });
      const [density, wide] = FULL[s.c], lanes = two ? 1 : wide;
      for (let l = 0; l < lanes; l++) {
        const n = Math.round((line.len / 1000) * density * share * (0.85 + this.rnd() * 0.3)); if (!n) continue;
        const o: Lane = { name: s.n, line, off: two ? -LANE / 2 : ((lanes - 1) / 2 - l) * LANE, right: l === lanes - 1, n, s: new Float64Array(n), v: new Float64Array(n), kind: new Uint8Array(n), hold: new Float32Array(n), seg: new Uint16Array(n) };
        for (let i = 0; i < n; i++) { o.s[i] = ((i + 0.6 * this.rnd()) * line.len) / n; o.v[i] = 4; let r = this.rnd(); o.kind[i] = (MIX.find(([, q]) => (r -= q) < 0) ?? MIX[0])[0]; if (!o.right && (o.kind[i] === Kind.combi || o.kind[i] === Kind.bus) && this.rnd() < 0.7) o.kind[i] = Kind.car; }
        this.lanes.push(o);
      }
    }
  }
  private drive(L: Lane, dt: number) {
    const { s, v, kind, hold, n } = L, { len, lights } = L.line;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n; let gap = s[j] - s[i] - SIZE[kind[j]][0], dv = v[i] - v[j]; if (j <= i) gap += len; if (n === 1) { gap = len; dv = 0; }
      for (const q of lights) {
        const d = q.at - s[i]; if (d < 0 || d > gap) continue;
        const now = (this.t + q.shift) % CYCLE - q.from; if ((now >= 0 && now < q.green) || d < (v[i] * v[i]) / 8 - 1) continue;   // green, or too late to stop
        gap = d; dv = v[i]; break;
      }
      // combis and buses stop at the kerb for passengers, wherever that is
      if (hold[i] > 0) { hold[i] -= dt; v[i] = Math.max(0, v[i] - 3 * dt); s[i] += v[i] * dt; continue; }
      if (L.right && (kind[i] === Kind.combi || kind[i] === Kind.bus) && this.rnd() < (v[i] * dt) / 350) hold[i] = 6 + 9 * this.rnd();
      const top = kind[i] >= Kind.bus ? 11 : 13, want = 2.2 + Math.max(0, v[i] * 1.3 + (v[i] * dv) / 3.4), a = 1.4 * (1 - (v[i] / top) ** 4 - (want / Math.max(0.3, gap)) ** 2);
      const next = Math.max(0, v[i] + Math.max(-7, a) * dt), go = Math.min(((v[i] + next) / 2) * dt, Math.max(0, gap - 0.6)); v[i] = next; s[i] += go;
    }
    // whoever reaches the end comes back in at the start, still in order
    if (s[n - 1] >= len) { const last = [s[n - 1] - len, v[n - 1], kind[n - 1], hold[n - 1]]; for (const a of [s, v, kind, hold]) a.copyWithin(1, 0, n - 1); s[0] = Math.max(0, last[0]); v[0] = last[1]; kind[0] = last[2]; hold[0] = last[3]; L.seg.copyWithin(1, 0, n - 1); L.seg[0] = 0; }
  }

  /* ---------- homes ---------- */
  private homes(streets: CarStreet[], door?: { x: number; y: number; homes: number }) {
    const w = waysOut([{ streets: streets as Street[] }], this.way), N = w.X.length, now = new Map<number, number>(), more = new Map<number, number>();
    streets.forEach((s, j) => w.legs[0][j].forEach(([a, b], k) => { const x = s.load?.[k] ?? 0, y = s.extra?.[k] ?? 0; if (x + y > 0) for (const q of [a * N + b, b * N + a]) { now.set(q, x); more.set(q, y); } }));
    // a corner that more homes leave than arrive at has homes of its own
    const inN = new Float64Array(N), inM = new Float64Array(N); let all = 0;
    for (let i = w.order.length - 1; i >= 0; i--) {
      const u = w.order[i], S = w.steps(u); let a = 0, b = 0;
      for (const q of S) { const k = u * N + q.v; a += now.get(k) ?? 0; b += more.get(k) ?? 0; }
      const da = Math.max(0, a - inN[u]), db = Math.max(0, b - inM[u]);
      if (da + db > 0.5) { all += da + db; this.sources.push({ u, upTo: all, extra: db / (da + db) }); }
      for (const q of S) { const k = u * N + q.v; inN[q.v] += now.get(k) ?? 0; inM[q.v] += more.get(k) ?? 0; }
    }
    for (const [k, x] of now) this.load.set(k, x + more.get(k)!);
    const u = door ? w.nearest(door.x, door.y) : -1; if (u >= 0 && door!.homes > 0) { all += door!.homes; this.sources.push({ u, upTo: all, extra: 1 }); }
    this.ways = w; this.rate = (all * (TRIPS[0] + TRIPS[1])) / 2 / 3600;
  }
  private leave() {
    const w = this.ways!, at = this.rnd() * (this.sources.at(-1)?.upTo ?? 0); let lo = 0, hi = this.sources.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (this.sources[m].upTo < at) lo = m + 1; else hi = m; }
    const from = this.sources[lo]; let u = from.u; const p: Pt[] = [[w.X[u], w.Y[u]]], N = w.X.length;
    for (let i = 0; i < 400; i++) {
      const S = w.steps(u); if (!S.length) break;
      const k = S.map((q) => q.share * (1e-3 + (this.load.get(u * N + q.v) ?? 0))); let r = this.rnd() * k.reduce((a, b) => a + b, 0), j = 0;
      while (j < S.length - 1 && (r -= k[j]) > 0) j++;
      u = S[j].v; p.push([w.X[u], w.Y[u]]);
    }
    if (this.way === 'in') p.reverse();
    if (p.length > 1) this.trips.push({ p, i: 0, d: 0, wait: this.way === 'out' ? 3 + 9 * this.rnd() : 0, kind: this.rnd() < from.extra ? Kind.added : Kind.home });
  }

  /** Move everything `dt` seconds of the street's own time. Steps longer than half a second are split. */
  step(dt: number) { for (; dt > 0.5; dt -= 0.5) this.advance(0.5); this.advance(dt); this.place(); }
  private advance(dt: number) {
    this.t += dt; for (const L of this.lanes) this.drive(L, dt);
    for (let due = this.rate * dt; due > 0; due--) if (due >= 1 || this.rnd() < due) this.leave();
    let k = 0;
    for (const c of this.trips) {
      let left = SIDE * dt;
      while (left > 0 && c.i < c.p.length - 1) { const l = Math.hypot(c.p[c.i + 1][0] - c.p[c.i][0], c.p[c.i + 1][1] - c.p[c.i][1]); if (c.d + left < l) { c.d += left; left = 0; } else if (c.i === c.p.length - 2) { c.d = l; c.wait -= dt; left = 0; } else { left -= l - c.d; c.d = 0; c.i++; } }
      if (c.i < c.p.length - 2 || c.wait > 0 || (this.way === 'in' && c.d < Math.hypot(c.p[c.i + 1][0] - c.p[c.i][0], c.p[c.i + 1][1] - c.p[c.i][1]) - 0.01)) this.trips[k++] = c;
    }
    this.trips.length = k;
  }
  private place() {
    const n = this.lanes.reduce((a, l) => a + l.n, 0) + this.trips.length; if (this.data.length < n * 4) this.data = new Float32Array(Math.ceil(n * 1.25) * 4);
    const o = this.data; let k = 0; const put = (x: number, y: number, h: number, off: number, kind: number) => { o[k++] = x - Math.sin(h) * off; o[k++] = y + Math.cos(h) * off; o[k++] = h; o[k++] = kind; };
    for (const L of this.lanes) { const { x, y, at } = L.line; for (let i = 0; i < L.n; i++) { let g = L.seg[i]; while (g < at.length - 2 && at[g + 1] < L.s[i]) g++; L.seg[i] = g; const l = at[g + 1] - at[g] || 1, f = Math.min(1, (L.s[i] - at[g]) / l); put(x[g] + (x[g + 1] - x[g]) * f, y[g] + (y[g + 1] - y[g]) * f, Math.atan2(y[g + 1] - y[g], x[g + 1] - x[g]), L.off, L.kind[i]); } }
    for (const c of this.trips) { const a = c.p[c.i], b = c.p[c.i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; put(a[0] + ((b[0] - a[0]) * c.d) / l, a[1] + ((b[1] - a[1]) * c.d) / l, Math.atan2(b[1] - a[1], b[0] - a[0]), -1.3, c.kind); }
    this.count = k / 4;
  }
  /** Cars from homes on the move right now, and how fast the avenues run, in km/h. */
  get moving() { let v = 0, n = 0; for (const L of this.lanes) for (let i = 0; i < L.n; i++) { v += L.v[i]; n++; } return { homes: this.trips.length, avenue: n, speed: n ? (v / n) * 3.6 : 0 }; }
}
function measure(p: Pt[]): Line {
  const at = new Float64Array(p.length); for (let i = 1; i < p.length; i++) at[i] = at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return { x: Float64Array.from(p, (q) => q[0]), y: Float64Array.from(p, (q) => q[1]), at, len: at[p.length - 1], lights: [] };
}
