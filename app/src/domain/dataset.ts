// The loaded data with a bounding box on every feature, and the spatial lookups the engine uses.
import { bb, inPoly, KX, KY, lineD } from './geometry.ts';
import type { Dataset, FC, Feature, LineGeometry, LngLat, OsmProps, PolyGeometry, RawData } from './types.ts';

const INDEXED = ['zoning', 'plan', 'roads', 'streets', 'changes', 'districts', 'soil', 'osm'] as const;

export function indexFC<T extends { features: { geometry: any }[] }>(fc: T): T {
  for (const f of fc.features as any[]) f._b = bb(f.geometry);
  return fc;
}
export function indexDataset(raw: RawData): Dataset {
  for (const k of INDEXED) indexFC(raw[k]);
  return raw as Dataset;
}

export function at<P>(fc: FC<P, PolyGeometry>, p: LngLat): Feature<P, PolyGeometry> | null {
  for (const f of fc.features) {
    const b = f._b;
    if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue;
    if (inPoly(p, f.geometry)) return f;
  }
  return null;
}
export function nearest<P>(fc: FC<P, LineGeometry>, p: LngLat, max: number): { f: Feature<P, LineGeometry>; d: number } | null {
  let best: Feature<P, LineGeometry> | null = null, bd = max;
  const dd = max / 90000;
  for (const f of fc.features) {
    const b = f._b;
    if (p[0] < b[0] - dd || p[0] > b[2] + dd || p[1] < b[1] - dd || p[1] > b[3] + dd) continue;
    const d = lineD(p, f.geometry);
    if (d < bd) { bd = d; best = f; }
  }
  return best ? { f: best, d: bd } : null;
}
/** Zones whose outline comes within 6 m of zf's outline. */
export function adjacent<P>(D: { zoning: FC<P, PolyGeometry> }, zf: Feature<P, PolyGeometry>): Feature<P, PolyGeometry>[] {
  const b = zf._b, dd = 8 / 90000, P = zf.geometry.type === 'Polygon' ? [zf.geometry.coordinates] : zf.geometry.coordinates;
  const edge: LineGeometry = { type: 'MultiLineString', coordinates: P.flat() }, out: Feature<P, PolyGeometry>[] = [];
  for (const f of D.zoning.features) {
    if (f === zf) continue;
    const g = f._b;
    if (g[0] > b[2] + dd || g[2] < b[0] - dd || g[1] > b[3] + dd || g[3] < b[1] - dd) continue;
    const Q = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    let hit = false;
    for (const poly of Q) { for (const v of poly[0]) { if (lineD(v, edge) < 6) { hit = true; break; } } if (hit) break; }
    if (hit) out.push(f);
  }
  return out;
}
/** Distance from p to a polygon's outer ring, 0 inside. */
export const ringD = (p: LngLat, f: Feature<any, PolyGeometry>) => {
  const g = f.geometry, R0 = g.type === 'Polygon' ? g.coordinates[0] : g.coordinates[0][0];
  return inPoly(p, g) ? 0 : lineD(p, { type: 'LineString', coordinates: R0 });
};
export interface Near { f: Feature<OsmProps, PolyGeometry>; lv: number; d: number }
/** OSM buildings with floors within rad metres, tallest first. */
export function osmNear(D: Dataset, p: LngLat, rad: number): Near[] {
  if (!D.osm) return [];
  const dd = rad / 90000;
  return D.osm.features
    .filter((f) => { const b = f._b; return !(p[0] < b[0] - dd || p[0] > b[2] + dd || p[1] < b[1] - dd || p[1] > b[3] + dd); })
    .map((f) => ({ f, lv: f.properties.lv, d: ringD(p, f) }))
    .filter((x) => x.d <= rad)
    .sort((a, b) => b.lv - a.lv || a.d - b.d);
}
export interface BldHit { f: Feature<OsmProps, PolyGeometry>; id: string | number; lv: number | null; pr?: number; nw?: string; mp?: string; mt?: string; mx?: number }
/** The building outline under p: OSM with floors first, then the "no floors yet" list. */
export function bldAt(D: Dataset, p: LngLat): BldHit | null {
  const hit = (fc: FC<OsmProps, PolyGeometry> | undefined, tag: boolean): BldHit | null => {
    if (!fc) return null;
    for (const f of fc.features) {
      const b = f._b;
      if (p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue;
      if (inPoly(p, f.geometry)) { const q = f.properties; return { f, id: q.id, lv: tag ? q.lv : null, pr: q.pr, nw: q.nw, mp: q.mp, mt: q.mt, mx: q.mx }; }
    }
    return null;
  };
  return hit(D.osm, true) || hit(D.todo, false);
}
export { KX, KY };
