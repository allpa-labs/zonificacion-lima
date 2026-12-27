// Drawings of a neighbourhood made of the same tiles as the model. Each function takes data and returns an SVG string, so
// the page, a report and a print sheet share one drawing. Text is left to the caller: figures carry no language.
import { FAMILIES, familyOf, type Family } from './looks.ts';
import { FLOOR, How, type Building, type Tile } from './types.ts';

export const INK = '#24352d', LOST = '#3a4270', GRID = '#cdb9a0';
/** Height classes: upper floor of each, and its colour. Size says the same thing, so colour is never alone. */
export const CLASSES: { to: number; c: string }[] = [{ to: 2, c: '#dcab34' }, { to: 5, c: '#6f9a3c' }, { to: 9, c: '#2f8199' }, { to: 15, c: '#1f4f45' }, { to: Infinity, c: '#c2492b' }];
export const classOf = (floors: number) => CLASSES.findIndex((c) => floors <= c.to);
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();
const circle = (x: number, y: number, r: number, c: string, a = 1, k = '') => `<circle${k && ` class="${k}"`} cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}"${a < 1 ? ` fill-opacity="${a}"` : ''}/>`;
export const floorsOf = (h: number) => Math.max(1, Math.round(h / FLOOR));
/** Only buildings whose height someone counted or a satellite estimated. The rest are drawn in the model but never counted. */
export const measured = (b: Building) => b.how !== How.unknown;

export type LatticeKind = 'now' | 'allowed' | 'sun';
export interface Mix { now: number; allowed: number; lost: number }
/** A hundred points that stand for a group: the buildings at every hundredth, from the lowest to the tallest. */
export function hundred(list: Building[]): Mix[] {
  const s = list.map((b) => ({ now: floorsOf(b.h), allowed: floorsOf(b.allowed), lost: b.sun?.lost ?? 0 })).sort((a, b) => a.now - b.now || a.allowed - b.allowed || a.lost - b.lost);
  return s.length ? Array.from({ length: 100 }, (_, i) => s[Math.floor(((i + 0.5) * s.length) / 100)]) : [];
}
/** Place of each hundredth on the lattice: scattered, and the same in every drawing so a point can be followed across. */
const SCATTER = (() => { const o = Array.from({ length: 100 }, (_, i) => i); let s = 11; for (let i = 99; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; })();
export function lattice(m: Mix[], kind: LatticeKind, step = 20): string {
  const w = step * 10, at = (i: number) => (i + 0.5) * step, k = step * 0.145, back: string[] = [], front: string[] = [];
  let g = ''; for (let i = 0; i < 10; i++) g += `M${at(i)} 0V${w}M0 ${at(i)}H${w}`;
  m.forEach((p, i) => {
    const x = at(SCATTER[i] % 10), y = at(Math.floor(SCATTER[i] / 10)), c = CLASSES[classOf(p.now)].c, r = Math.sqrt(p.now) * k, group = `k${classOf(kind === 'allowed' ? p.allowed : p.now)}`;   // the class it is counted in
    if (kind === 'allowed' && p.allowed > p.now) back.push(circle(x, y, Math.sqrt(p.allowed) * k, CLASSES[classOf(p.allowed)].c, 0.5, group));
    if (kind === 'sun') { if (p.lost >= 1) back.push(circle(x, y, Math.sqrt(p.lost) * k * 1.9, LOST, 0.42)); front.push(circle(x, y, step * 0.085, p.lost >= 1 ? LOST : GRID)); } else front.push(circle(x, y, r, c, 1, group));
  });
  return `<svg viewBox="${-step * 0.2} ${-step * 0.2} ${w + step * 0.4} ${w + step * 0.4}" overflow="visible"><path d="${g}" stroke="${GRID}" stroke-width="${step * 0.035}" fill="none"/>${back.join('')}${front.join('')}</svg>`;
}

export interface Frame { x0: number; y0: number; x1: number; y1: number; w: number }
const project = (f: Frame) => { const k = f.w / (f.x1 - f.x0); return { k, h: (f.y1 - f.y0) * k, X: (x: number) => (x - f.x0) * k, Y: (y: number) => (f.y1 - y) * k }; };
export const FAMILY_HUE: Record<Family, string> = { low: '#a9ad3f', mid: '#3f9170', high: '#1f5148', shops: '#dca62f', public: '#8878c2', open: '#8ca67e', other: '#a8aca4' };

/** The whole study area as a lattice: the core is how tall each cell is today, the halo how tall zoning lets it be. */
export function heightField(tiles: Tile[], frame: Frame, cell: number, include: (b: Building) => boolean): string {
  const { k, h, X, Y } = project(frame), cells = new Map<string, { x: number; y: number; a: number; now: number; then: number; f: Record<string, number> }>();
  for (const t of tiles) for (const b of t.buildings) if (include(b)) {
    const i = Math.floor(b.r[0] / cell), j = Math.floor(b.r[1] / cell), q = `${i},${j}`;
    let c = cells.get(q); if (!c) cells.set(q, (c = { x: (i + 0.5) * cell, y: (j + 0.5) * cell, a: 0, now: 0, then: 0, f: {} }));
    c.a += b.area; c.now += (b.area * b.h) / FLOOR; c.then += (b.area * b.allowed) / FLOOR; const f = familyOf(b.zone); c.f[f] = (c.f[f] ?? 0) + b.area;
  }
  let back = '', front = ''; const u = cell * k * 0.17;
  for (const c of cells.values()) {
    const fam = FAMILIES.reduce((a, f) => ((c.f[f] ?? 0) > (c.f[a] ?? 0) ? f : a), 'other' as Family), hue = FAMILY_HUE[fam], a = c.now / c.a, z = c.then / c.a;
    if (z > a + 0.3) back += circle(X(c.x), Y(c.y), Math.sqrt(z) * u, hue, 0.42);
    front += circle(X(c.x), Y(c.y), Math.sqrt(a) * u, hue);
  }
  return `<svg viewBox="0 0 ${f1(frame.w)} ${f1(h)}">${streetPaths(tiles, frame)}${back}${front}</svg>`;
}
const AVENUE = /^(motorway|trunk|primary|secondary)$/, DRIVE = /^(motorway|trunk|primary|secondary|tertiary|residential|living_street|unclassified)$/;
function streetPaths(tiles: Tile[], frame: Frame): string {
  const { X, Y } = project(frame); let a = '', b = '';
  for (const t of tiles) for (const s of t.streets) if (DRIVE.test(s.c)) { let d = ''; for (let i = 0; i < s.p.length; i += 2) d += `${i ? 'L' : 'M'}${f1(X(s.p[i]))} ${f1(Y(s.p[i + 1]))}`; if (AVENUE.test(s.c)) a += d; else b += d; }
  return `<g fill="none"><path d="${b}" stroke="${GRID}" stroke-width=".35" stroke-opacity=".75"/><path d="${a}" stroke="${GRID}" stroke-width="1"/></g>`;
}
/** Side streets as streams that swell on the way to the avenue. Width follows the homes added behind them. */
export function streams(tiles: Tile[], frame: Frame, colour = LOST, scale = 1): string {
  const { X, Y } = project(frame), bins = new Map<number, string>();
  for (const t of tiles) for (const s of t.streets) s.load?.forEach((v, i) => { if (v < 3) return; const w = Math.round(Math.sqrt(v) * 2) / 2; const p = s.p; bins.set(w, `${bins.get(w) ?? ''}M${f1(X(p[i * 2]))} ${f1(Y(p[i * 2 + 1]))}L${f1(X(p[i * 2 + 2]))} ${f1(Y(p[i * 2 + 3]))}`); });
  const h = project(frame).h;
  return `<svg viewBox="0 0 ${f1(frame.w)} ${f1(h)}">${streetPaths(tiles, frame)}<g fill="none" stroke="${colour}" stroke-linecap="round">${[...bins].sort((a, b) => a[0] - b[0]).map(([w, d]) => `<path d="${d}" stroke-width="${f1(w * 0.17 * scale)}"/>`).join('')}</g></svg>`;
}

/** The buildings in the order the threads are drawn. */
export const threadOrder = (list: Building[]) => list.filter((b) => b.sun && b.sun.now > 0).sort((a, b) => a.sun!.now - b.sun!.now);
/** Every building as one thread, from the sun its walls get today to what is left at the zoning height. */
export function threads(list: Building[], w: number, h: number): string {
  const s = threadOrder(list).map((b) => b.sun!), top = 7, Y = (v: number) => h - (Math.min(top, v) / top) * h, X = (i: number) => ((i + 0.5) / s.length) * w;
  let loss = '', a = '', b = ''; const bw = Math.min(2, (w / s.length) * 0.5);
  s.forEach((v, i) => { const x = f1(X(i)); if (v.now - v.then > 0.05) loss += `M${x} ${f1(Y(v.now))}V${f1(Y(v.then))}`; a += circle(X(i), Y(v.now), 1.1, '#e2ab2f'); if (v.now - v.then > 0.05) b += circle(X(i), Y(v.then), 1.1, LOST); });
  const grid = [0, 2, 4, 6].map((v) => `M0 ${f1(Y(v))}H${w}`).join('');
  return `<svg viewBox="0 -4 ${w} ${h + 8}" overflow="visible"><path d="${grid}" stroke="${GRID}" stroke-width=".6"/><path d="${loss}" stroke="${LOST}" stroke-opacity=".45" stroke-width="${f1(bw)}"/>${a}${b}</svg>`;
}

/** One side of a street, unrolled: today in solid line, what zoning allows above it. `side` 1 is left of the walking direction. */
export function streetSection(tiles: Tile[], line: number[], side: 1 | -1, metresWide: number, w: number, tint = '#e3b13a'): { svg: string; ratio: number; max: number } {
  const step = 2, n = Math.floor(metresWide / step), now = new Float32Array(n), then = new Float32Array(n), who = new Int32Array(n).fill(-1);
  const x0 = line[0], y0 = line[1], L = Math.hypot(line[2] - x0, line[3] - y0), ux = (line[2] - x0) / L, uy = (line[3] - y0) / L;
  let id = 0;
  for (const t of tiles) for (const b of t.buildings) {
    id++; let s0 = Infinity, s1 = -Infinity, off = Infinity, middle = 0;
    for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[i] - x0, dy = b.r[i + 1] - y0, s = dx * ux + dy * uy, o = (dy * ux - dx * uy) * side; s0 = Math.min(s0, s); s1 = Math.max(s1, s); off = Math.min(off, Math.abs(o)); middle += o; }
    // a building belongs to the side its middle is on
    if (middle <= 0 || off > 42 || s1 < 0 || s0 > metresWide || b.area < 40) continue;
    for (let i = Math.max(0, Math.round(s0 / step)); i < Math.min(n, Math.round(s1 / step)); i++) if (who[i] < 0 || b.allowed > then[i]) { now[i] = b.h; then[i] = b.allowed; who[i] = id; }
  }
  const max = Math.max(12, ...then), k = w / metresWide, h = max * k + 6, Y = (z: number) => f1(h - 1 - z * k), X = (i: number) => f1(i * step * k);
  let a = '', c = '', fl = '', gl = '';
  for (let i = 0; i < n;) { let e = i + 1; while (e < n && who[e] === who[i]) e++; if (who[i] >= 0) { const A = now[i], B = then[i]; if (B > A + 1) { c += `M${X(i)} ${Y(A)}V${Y(B)}H${X(e)}V${Y(A)}`; for (let z = Math.ceil(A / 3) * 3; z < B; z += 3) gl += `M${X(i)} ${Y(z)}H${X(e)}`; } a += `M${X(i)} ${Y(0)}V${Y(A)}H${X(e)}V${Y(0)}`; for (let z = 3; z < A - 0.5; z += 3) fl += `M${X(i)} ${Y(z)}H${X(e)}`; } i = e; }
  return { ratio: w / h, max, svg: `<svg viewBox="0 0 ${w} ${f1(h)}"><path d="${c}" fill="${tint}" fill-opacity=".34" stroke="${INK}" stroke-opacity=".5" stroke-width=".5"/><path d="${gl}" stroke="${tint}" stroke-width=".45"/><path d="${a}" fill="#fffffb" stroke="${INK}" stroke-width=".9"/><path d="${fl}" stroke="${INK}" stroke-opacity=".3" stroke-width=".4"/><path d="M0 ${Y(0)}H${w}" stroke="${INK}" stroke-width="1.4"/></svg>` };
}
