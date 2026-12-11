// Shapes of public/data/data.json and rules.json, as written by scripts/build_app_data.py.
export type LngLat = [number, number];
export type BBox = [number, number, number, number];

export type Geometry =
  | { type: 'Point'; coordinates: LngLat }
  | { type: 'LineString'; coordinates: LngLat[] }
  | { type: 'MultiLineString'; coordinates: LngLat[][] }
  | { type: 'Polygon'; coordinates: LngLat[][] }
  | { type: 'MultiPolygon'; coordinates: LngLat[][][] };
export type PolyGeometry = Extract<Geometry, { type: 'Polygon' | 'MultiPolygon' }>;
export type LineGeometry = Extract<Geometry, { type: 'LineString' | 'MultiLineString' }>;

export interface Feature<P = Record<string, any>, G extends Geometry = Geometry> { type: 'Feature'; properties: P; geometry: G; _b: BBox }
export interface FC<P = Record<string, any>, G extends Geometry = Geometry> { type: 'FeatureCollection'; features: Feature<P, G>[] }

/** z: zone code, d: district, rb: rulebook, w: on a road with width, tf: how the height is set,
 *  tb: floors on a 300 m² lot without bonus, tm: most floors any lot reaches, o: zoning change note */
export interface ZoneProps { z: string; d: string; rb: string; w?: number; tf?: string; tb?: number; tm?: number; o?: string }
export interface OsmProps { lv: number; id: string | number; mp?: string; mt?: string; mx?: number; pr?: number; nw?: string }
export interface RoadProps { n: string; w: number; ws: string; t: string }

export interface RawData {
  zoning: FC<ZoneProps, PolyGeometry>;
  plan: FC<{ alt_code: string | null; tb?: number }, PolyGeometry>;
  roads: FC<RoadProps, LineGeometry>;
  changes: FC<{ k: string; ord: string; yr: string | number; txt: string; url?: string }, PolyGeometry>;
  streets: FC<{ n: string }, LineGeometry>;
  street_search: { districts: string[]; items: [string, number, number, number, number, number][] };
  districts: FC<{ n: string }, PolyGeometry>;
  boundary: FC<Record<string, any>, Extract<Geometry, { type: 'Point' }>>;
  conflicts: any[];
  soil: FC<{ sz: string }, PolyGeometry>;
  osm: FC<OsmProps, PolyGeometry>;
  osm_cov: Record<string, number>;
  mapping: any;
  tripoints: any[];
  whatif: any;
  built?: any;
}
export interface Addresses { streets: string[]; items: [number, number, number, number][] }
export interface Dataset extends RawData { todo?: FC<OsmProps, PolyGeometry>; addr?: Addresses }

export type Rules = Record<string, any>;

/** Form inputs as the engine reads them. */
export interface Inputs { lot: number | null; park: boolean; w: number | null; res: true; vis: boolean }
