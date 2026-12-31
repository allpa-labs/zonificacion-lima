// Flat-earth geometry in metres around Lima (same constants as the old page and scripts/engine.py).
import type { BBox, Feature, Geometry, LineGeometry, LngLat, PolyGeometry } from './types.ts';

export const KY = 110540;
export const KX = (p: LngLat) => 111320 * Math.cos((p[1] * Math.PI) / 180);

export function bb(g: Geometry): BBox {
  let a: BBox = [1e9, 1e9, -1e9, -1e9];
  const w = (c: any): void => {
    if (typeof c[0] === 'number') a = [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[2], c[0]), Math.max(a[3], c[1])];
    else c.forEach(w);
  };
  w(g.coordinates);
  return a;
}
export function inRing(p: LngLat, r: LngLat[]): boolean {
  let i = false;
  for (let j = 0, k = r.length - 1; j < r.length; k = j++) {
    const xi = r[j][0], yi = r[j][1], xk = r[k][0], yk = r[k][1];
    if (yi > p[1] !== yk > p[1] && p[0] < ((xk - xi) * (p[1] - yi)) / (yk - yi) + xi) i = !i;
  }
  return i;
}
export function inPoly(p: LngLat, g: PolyGeometry): boolean {
  const P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return P.some((poly) => inRing(p, poly[0]) && !poly.slice(1).some((h) => inRing(p, h)));
}
export function segD(p: LngLat, a: LngLat, b: LngLat, kx: number): number {
  const ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * KY, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * KY, L = dx * dx + dy * dy;
  let t = L ? -(ax * dx + ay * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(ax + t * dx, ay + t * dy);
}
export function lineD(p: LngLat, g: LineGeometry): number {
  const kx = KX(p), L = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
  let m = 1e9;
  for (const l of L) for (let i = 1; i < l.length; i++) m = Math.min(m, segD(p, l[i - 1], l[i], kx));
  return m;
}
export const dist = (a: LngLat, b: LngLat) => Math.hypot((a[0] - b[0]) * KX(a), (a[1] - b[1]) * KY);
export const cen = (f: Pick<Feature, '_b'>): LngLat => [(f._b[0] + f._b[2]) / 2, (f._b[1] + f._b[3]) / 2];
export const fmt = (x: number | string) => (Number.isInteger(+x) ? String(x) : (+x).toFixed(1));

/** A closed ring of radius r metres around c, as a LineString collection (map outline). */
export function circle(c: LngLat, r: number) {
  const kx = KX(c), pts: LngLat[] = [];
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * 2 * Math.PI; pts.push([c[0] + (r * Math.cos(a)) / kx, c[1] + (r * Math.sin(a)) / KY]); }
  return { type: 'FeatureCollection' as const, features: [{ type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: pts }, properties: {} }] };
}
/** The 250 m ring polygon drawn around the selected point (old setPin). */
export function ringPolygon(p: LngLat, r = 250) {
  const ring: LngLat[] = [];
  for (let i = 0; i <= 48; i++) { const a = (i / 48) * 2 * Math.PI; ring.push([p[0] + (r * Math.cos(a)) / KX(p), p[1] + (r * Math.sin(a)) / KY]); }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [ring] } };
}
