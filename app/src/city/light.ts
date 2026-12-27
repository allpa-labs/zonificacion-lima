// Sun on walls and ground, from a height raster. Pure: the build script runs it over the whole city, the browser runs
// the same code around a building someone is trying out. x east, y north, z up, in metres.
import { FLOOR, type Shape } from './types.ts';

export const CELL = 2, GROUND = 5;   // height raster and ground sample spacing, m
const RAD = Math.PI / 180, LAT = -12.09, LON = -77.05;
export type Vec = [number, number, number];
export interface Box { x0: number; y0: number; w: number; h: number }
export interface Raster { box: Box; nx: number; ny: number; H: Float32Array; id: Int32Array }

/** Unit vector towards the sun at a Lima clock hour. NOAA low-precision formulas. */
export function sunDir(month: number, day: number, hour: number): Vec {
  const n = (Date.UTC(2026, month - 1, day) + (hour + 5) * 36e5) / 864e5 + 2440587.5 - 2451545;
  const L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * RAD;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = 23.439 * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), dec = Math.asin(Math.sin(eps) * Math.sin(lam));
  const H = ((((18.697374558 + 24.06570982441908 * n) % 24) + 24) % 24 * 15 + LON) * RAD - ra, la = LAT * RAD;
  const alt = Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H));
  const az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(H));
  return [Math.sin(az) * Math.cos(alt), Math.cos(az) * Math.cos(alt), Math.sin(alt)];
}
/** Every half hour with the sun at least 3 degrees up. */
export function sunDay(month: number, day: number): Vec[] {
  const out: Vec[] = [];
  for (let h = 5.25; h < 19; h += 0.5) { const d = sunDir(month, day, h); if (d[2] > 0.052) out.push(d); }
  return out;
}

export function inRing(r: number[], x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
}
export const inShape = (s: Shape, x: number, y: number) => inRing(s.r, x, y) && !(s.i ?? []).some((h) => inRing(h, x, y));

/** Paint shapes into a height raster. Each cell keeps the tallest shape and its index. */
export function raster<T extends Shape>(box: Box, shapes: T[], height: (s: T, k: number) => number): Raster {
  const nx = Math.ceil(box.w / CELL), ny = Math.ceil(box.h / CELL), H = new Float32Array(nx * ny), id = new Int32Array(nx * ny).fill(-1);
  shapes.forEach((s, k) => {
    const h = height(s, k);
    if (!(h > 0)) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < s.r.length; i += 2) { x0 = Math.min(x0, s.r[i]); x1 = Math.max(x1, s.r[i]); y0 = Math.min(y0, s.r[i + 1]); y1 = Math.max(y1, s.r[i + 1]); }
    const i0 = Math.max(0, Math.floor((x0 - box.x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((x1 - box.x0) / CELL));
    const j0 = Math.max(0, Math.floor((y0 - box.y0) / CELL)), j1 = Math.min(ny - 1, Math.floor((y1 - box.y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++)
      if (h > H[j * nx + i] && inShape(s, box.x0 + (i + 0.5) * CELL, box.y0 + (j + 0.5) * CELL)) { H[j * nx + i] = h; id[j * nx + i] = k; }
  });
  return { box, nx, ny, H, id };
}
export const cellAt = (R: Raster, x: number, y: number) => {
  const i = Math.floor((x - R.box.x0) / CELL), j = Math.floor((y - R.box.y0) / CELL);
  return i < 0 || j < 0 || i >= R.nx || j >= R.ny ? -1 : j * R.nx + i;
};

/** Height of the shadow over every cell for one direction: a point is lit when it is above it.
 *  One sweep away from the light, so the cost depends on the area and not on how many buildings stand on it. */
export function shadowTop(R: Raster, d: Vec, out: Float32Array): Float32Array {
  const { nx, ny, H } = R, xMajor = Math.abs(d[0]) >= Math.abs(d[1]), big = Math.max(Math.abs(d[0]), Math.abs(d[1]));
  if (big < 1e-6) { out.set(H); return out; }
  const drop = (CELL * d[2]) / big, side = (xMajor ? d[1] : d[0]) / big, dir = (xMajor ? d[0] : d[1]) > 0 ? 1 : -1;
  const steps = xMajor ? nx : ny, n = xMajor ? ny : nx, sm = xMajor ? 1 : nx, sk = xMajor ? nx : 1;
  for (let s = 0; s < steps; s++) {
    const m = dir > 0 ? steps - 1 - s : s, prev = (m + dir) * sm;
    for (let k = 0; k < n; k++) {
      const o = m * sm + k * sk;
      let v = H[o];
      if (s) {
        const q = k + side, a = Math.floor(q), t = q - a;
        const A = a >= 0 && a < n ? out[prev + a * sk] : 0, B = a + 1 >= 0 && a + 1 < n ? out[prev + (a + 1) * sk] : 0;
        const up = A + (B - A) * t - drop;
        if (up > v) v = up;
      }
      out[o] = v;
    }
  }
  return out;
}

export interface Points { n: number; x: Float32Array; y: Float32Array; z: Float32Array; nx: Float32Array; ny: Float32Array; own: Int32Array; ground: number }
/** Where sun is measured: open ground on a grid, then every wall, floor by floor in bays of about 5 m. */
export function samplePoints(ground: Box, buildings: (Shape & { h: number })[]): Points {
  const x: number[] = [], y: number[] = [], z: number[] = [], nx: number[] = [], ny: number[] = [], own: number[] = [];
  const add = (...v: number[]) => { x.push(v[0]); y.push(v[1]); z.push(v[2]); nx.push(v[3]); ny.push(v[4]); own.push(v[5]); };
  for (let j = GROUND / 2; j < ground.h; j += GROUND) for (let i = GROUND / 2; i < ground.w; i += GROUND) add(ground.x0 + i, ground.y0 + j, 0, 0, 0, -1);
  const nGround = x.length;
  buildings.forEach((b, k) => {
    const floors = Math.max(1, Math.round(b.h / FLOOR)), dz = b.h / floors;
    for (const r of [b.r, ...(b.i ?? [])]) for (let i = 0; i < r.length; i += 2) {
      const dx = r[(i + 2) % r.length] - r[i], dy = r[(i + 3) % r.length] - r[i + 1], len = Math.hypot(dx, dy);
      if (len < 0.5) continue;
      // rings run counter-clockwise and holes clockwise, so outside is on the right
      const ox = dy / len, oy = -dx / len, m = Math.max(1, Math.round(len / 5));
      for (let f = 0; f < floors; f++) for (let c = 0; c < m; c++) { const t = (c + 0.5) / m; add(r[i] + dx * t + ox * CELL, r[i + 1] + dy * t + oy * CELL, (f + 0.5) * dz, ox, oy, k); }
    }
  });
  const F = Float32Array;
  return { n: x.length, x: F.from(x), y: F.from(y), z: F.from(z), nx: F.from(nx), ny: F.from(ny), own: Int32Array.from(own), ground: nGround };
}

/** Clear-sky hours of direct sun at every point. */
export function sunHours(R: Raster, P: Points, day: Vec[]): Float32Array {
  const top = new Float32Array(R.nx * R.ny), v = new Float32Array(P.n), cell = new Int32Array(P.n);
  for (let i = 0; i < P.n; i++) cell[i] = cellAt(R, P.x[i], P.y[i]);
  for (const d of day) {
    shadowTop(R, d, top);
    for (let i = 0; i < P.n; i++) {
      if (i >= P.ground && P.nx[i] * d[0] + P.ny[i] * d[1] <= 0.02) continue;
      if (cell[i] < 0 || top[cell[i]] <= P.z[i] + 0.3) v[i] += 0.5;
    }
  }
  return v;
}
