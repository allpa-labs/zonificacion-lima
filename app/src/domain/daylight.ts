// Sun position (NOAA / Astronomical Almanac low-precision formulas) and building shadows on the ground.
import { Bins, heightIn, type Building, type Scenario } from './buildings';
import { inPoly, inRing, KX, KY } from './geometry';
import type { BBox, LngLat } from './types';

const RAD = Math.PI / 180;
/** Lima has no daylight saving: UTC−5 all year. */
export const LIMA_UTC_OFFSET = -5;
export const DAYS = { jun: '06-21', dic: '12-21' } as const;
export type Day = keyof typeof DAYS;

/** Sun altitude above the horizon and azimuth clockwise from north, both in radians. */
export function sunPosition(date: Date, lat: number, lon: number): { alt: number; az: number } {
  const n = date.getTime() / 86400000 + 2440587.5 - 2451545.0;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const gmst = (((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24;
  const H = (gmst * 15 + lon) * RAD - ra, la = lat * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return { alt, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}

/** The moment of a Lima clock time (hour may have decimals) on a day of the year. */
export function limaTime(day: Day, hour: number, year = 2026): Date {
  const [m, d] = DAYS[day].split('-').map(Number);
  return new Date(Date.UTC(year, m - 1, d, 0, 0, 0) + (hour - LIMA_UTC_OFFSET) * 3600000);
}

export interface Sun { alt: number; az: number }
export const sunAt = (day: Day, hour: number, p: LngLat): Sun => sunPosition(limaTime(day, hour), p[1], p[0]);

/** Ground shift of a shadow per metre of height, in metres east and north. Null when the sun is down. */
export function shadowStep(sun: Sun): [number, number] | null {
  if (sun.alt <= 0.02) return null;
  const k = 1 / Math.tan(sun.alt);
  return [-Math.sin(sun.az) * k, -Math.cos(sun.az) * k];
}

function hull(pts: [number, number][]): [number, number][] {
  const P = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (P.length < 3) return P;
  const cr = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo: [number, number][] = [], up: [number, number][] = [];
  for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

export interface Shadow { ring: LngLat[]; _b: BBox; b: Building }
/** The ground shadow of a building of height h: the hull of its outline and the outline shifted away from the sun.
 *  Exact for convex outlines, a little generous for L or U shapes. */
export function shadowOf(b: Building, h: number, step: [number, number]): Shadow | null {
  if (h <= 0) return null;
  const o = b.ring[0], kx = KX(o), dx = step[0] * h, dy = step[1] * h, pts: [number, number][] = [];
  for (const p of b.ring) { const x = (p[0] - o[0]) * kx, y = (p[1] - o[1]) * KY; pts.push([x, y], [x + dx, y + dy]); }
  const ring = hull(pts).map(([x, y]) => [o[0] + x / kx, o[1] + y / KY] as LngLat);
  ring.push(ring[0]);
  let bx: BBox = [1e9, 1e9, -1e9, -1e9];
  for (const p of ring) bx = [Math.min(bx[0], p[0]), Math.min(bx[1], p[1]), Math.max(bx[2], p[0]), Math.max(bx[3], p[1])];
  return { ring, _b: bx, b };
}

export function shadows(B: Building[], s: Scenario, sun: Sun): Shadow[] {
  const step = shadowStep(sun);
  if (!step) return [];
  const out: Shadow[] = [];
  for (const b of B) { const sh = shadowOf(b, heightIn(b, s), step); if (sh) out.push(sh); }
  return out;
}

/** Longest shadow a building nearby could cast onto p, in degrees, to limit the search. */
const REACH_M = 400;

/** Is the ground at p in the shadow of a building (other than one p stands inside)? */
export function shaded(p: LngLat, near: Building[], s: Scenario, step: [number, number] | null): boolean {
  if (!step) return true;
  for (const b of near) {
    const h = heightIn(b, s);
    if (h <= 0 || inPoly(p, b.geometry)) continue;
    const sh = shadowOf(b, h, step);
    if (sh && p[0] >= sh._b[0] && p[0] <= sh._b[2] && p[1] >= sh._b[1] && p[1] <= sh._b[3] && inRing(p, sh.ring)) return true;
  }
  return false;
}

const around = (p: LngLat, m: number): BBox => { const dx = m / KX(p), dy = m / KY; return [p[0] - dx, p[1] - dy, p[0] + dx, p[1] + dy]; };

/** Hours of direct sun on the ground at p over a day, in 15-minute steps. */
export function sunHours(p: LngLat, bins: Bins<Building>, s: Scenario, day: Day, stepMin = 15): number {
  const near = bins.query(around(p, REACH_M));
  let sunny = 0;
  for (let t = 5; t < 19; t += stepMin / 60) {
    const step = shadowStep(sunAt(day, t + stepMin / 120, p));
    if (step && !shaded(p, near, s, step)) sunny += stepMin / 60;
  }
  return sunny;
}

/** Share of open ground (not under a roof) within r metres of p that is in shadow at one moment. */
export function shadedShare(p: LngLat, bins: Bins<Building>, s: Scenario, sun: Sun, r = 250, grid = 12): number | null {
  const step = shadowStep(sun);
  if (!step) return null;
  const near = bins.query(around(p, r + REACH_M)), sh = near.map((b) => shadowOf(b, heightIn(b, s), step)).filter((x): x is Shadow => !!x);
  const roofs = bins.query(around(p, r));
  const kx = KX(p);
  let open = 0, dark = 0;
  for (let y = -r; y <= r; y += grid) for (let x = -r; x <= r; x += grid) {
    if (x * x + y * y > r * r) continue;
    const q: LngLat = [p[0] + x / kx, p[1] + y / KY];
    if (roofs.some((b) => q[0] >= b._b[0] && q[0] <= b._b[2] && q[1] >= b._b[1] && q[1] <= b._b[3] && inPoly(q, b.geometry))) continue;
    open++;
    if (sh.some((z) => q[0] >= z._b[0] && q[0] <= z._b[2] && q[1] >= z._b[1] && q[1] <= z._b[3] && inRing(q, z.ring))) dark++;
  }
  return open ? dark / open : null;
}
