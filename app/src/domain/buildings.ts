// One typed record per OpenStreetMap building outline: today's height and where it comes from, the zone it sits
// in, and what zoning allows on it (the ghost). The analysis layers (daylight, crowding, traffic) read only this.
import { at } from './dataset';
import { bb, inPoly, KX, KY } from './geometry';
import type { BBox, Dataset, Feature, LngLat, OsmProps, PolyGeometry, Rules } from './types';

/** osm: floors from OpenStreetMap · estimado: read from satellite images · none: no height yet (drawn flat) */
export type HeightSrc = 'osm' | 'estimado' | 'none';
export type Scenario = 'hoy' | 'max';

export interface Building {
  id: string;
  geometry: PolyGeometry;
  /** outer ring of the largest part, for shadows */
  ring: LngLat[];
  /** a point inside the outline */
  c: LngLat;
  _b: BBox;
  /** footprint in m² */
  area: number;
  floors: number | null;
  /** today's height in metres, 0 when unknown */
  h: number;
  src: HeightSrc;
  zone: string | null;
  /** in a residential or commercial zone: people can live there */
  res: boolean;
  /** floors on a typical 300 m² lot without bonuses (the "Altura permitida" map), null where zoning sets none */
  allowedFloors: number | null;
  allowedH: number | null;
}

export const FLOOR_M = 3;
/** Estimated heights from scripts/enrich_city_tiles.py: OSM id → metres. */
export type HeightEstimates = Record<string, number>;

const RES = /^(R|C|VT)/;

/** Area of a ring in m², flat-earth around its first vertex. */
export function ringArea(r: LngLat[]): number {
  if (r.length < 3) return 0;
  const kx = KX(r[0]);
  let s = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - r[0][0]) * kx * (r[i][1] - r[0][1]) * KY - (r[i][0] - r[0][0]) * kx * (r[j][1] - r[0][1]) * KY;
  return Math.abs(s) / 2;
}
export function polyArea(g: PolyGeometry): number {
  const P = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return P.reduce((a, poly) => a + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);
}
function mainRing(g: PolyGeometry): LngLat[] {
  if (g.type === 'Polygon') return g.coordinates[0];
  let best = g.coordinates[0][0], ba = -1;
  for (const p of g.coordinates) { const a = ringArea(p[0]); if (a > ba) { ba = a; best = p[0]; } }
  return best;
}
/** A point inside the outline: the area centroid when it falls inside, else the middle of the longest inner chord. */
export function inside(g: PolyGeometry): LngLat {
  const r = mainRing(g);
  let cx = 0, cy = 0, a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const f = r[j][0] * r[i][1] - r[i][0] * r[j][1];
    a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f;
  }
  if (a) { const c: LngLat = [cx / (3 * a), cy / (3 * a)]; if (inPoly(c, g)) return c; }
  // fall back: midpoints between vertex pairs until one is inside
  for (let i = 0; i < r.length; i++) for (let j = i + 2; j < r.length; j++) {
    const m: LngLat = [(r[i][0] + r[j][0]) / 2, (r[i][1] + r[j][1]) / 2];
    if (inPoly(m, g)) return m;
  }
  return r[0];
}

/** Floors zoning allows at a point, as the "Altura permitida" map paints it: heights-plan strip first, then zone. */
export function allowedAt(D: Pick<Dataset, 'plan' | 'zoning'>, p: LngLat): { zone: string | null; floors: number | null } {
  const z = at(D.zoning, p);
  let floors: number | null = z?.properties.tb ?? null;
  for (const f of D.plan.features) {
    const b = f._b;
    if (f.properties.tb == null || p[0] < b[0] || p[0] > b[2] || p[1] < b[1] || p[1] > b[3]) continue;
    if (inPoly(p, f.geometry)) { floors = f.properties.tb; break; }
  }
  return { zone: z?.properties.z ?? null, floors: floors && floors > 0 ? floors : null };
}

export function toBuilding(D: Pick<Dataset, 'plan' | 'zoning'>, f: Feature<OsmProps, PolyGeometry>, est: HeightEstimates | null, floorM = FLOOR_M): Building {
  const g = f.geometry, c = inside(g), id = String(f.properties.id);
  let floors: number | null = f.properties.lv > 0 ? f.properties.lv : null, h = 0, src: HeightSrc = 'none';
  if (floors) { h = floors * floorM; src = 'osm'; }
  else if (est && est[id] > 0) { h = est[id]; floors = Math.max(1, Math.round(h / floorM)); src = 'estimado'; }
  const a = allowedAt(D, c);
  return {
    id, geometry: g, ring: mainRing(g), c, _b: f._b ?? bb(g), area: polyArea(g), floors, h, src,
    zone: a.zone, res: !!a.zone && RES.test(a.zone), allowedFloors: a.floors, allowedH: a.floors ? a.floors * floorM : null,
  };
}

/** Every outline: the ones with floors and, once loaded, the "no floors yet" list. */
export function buildBuildings(D: Pick<Dataset, 'plan' | 'zoning' | 'osm' | 'todo'>, est: HeightEstimates | null, R?: Rules): Building[] {
  const floorM = R?.rulebooks?.ATN2?.floor_m ?? FLOOR_M;
  const out: Building[] = [];
  for (const f of D.osm.features) out.push(toBuilding(D, f, est, floorM));
  for (const f of D.todo?.features ?? []) out.push(toBuilding(D, f, est, floorM));
  return out;
}

/** Height a building has in a scenario: today, or the larger of today and what zoning allows. */
export const heightIn = (b: Building, s: Scenario) => (s === 'hoy' ? b.h : Math.max(b.h, b.allowedH ?? 0));
export const floorsIn = (b: Building, s: Scenario) => (s === 'hoy' ? b.floors ?? 0 : Math.max(b.floors ?? 0, b.allowedFloors ?? 0));

/** A coarse grid over the buildings so the analyses only look at neighbours. */
export class Bins<T extends { _b: BBox }> {
  private cells = new Map<string, T[]>();
  constructor(items: T[], private size = 0.002) { for (const it of items) for (const k of this.keys(it._b)) { let a = this.cells.get(k); if (!a) this.cells.set(k, (a = [])); a.push(it); } }
  private *keys(b: BBox) {
    const s = this.size;
    for (let x = Math.floor(b[0] / s); x <= Math.floor(b[2] / s); x++) for (let y = Math.floor(b[1] / s); y <= Math.floor(b[3] / s); y++) yield x + ':' + y;
  }
  /** Items whose box meets b (each once). */
  query(b: BBox): T[] {
    const seen = new Set<T>(), out: T[] = [];
    for (const k of this.keys(b)) for (const it of this.cells.get(k) ?? []) {
      if (seen.has(it)) continue; seen.add(it);
      const q = it._b;
      if (q[0] <= b[2] && q[2] >= b[0] && q[1] <= b[3] && q[3] >= b[1]) out.push(it);
    }
    return out;
  }
}
