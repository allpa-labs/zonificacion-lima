// The heavy analysis work, as plain functions on a held model: run inside the worker in the browser, or directly
// where there is no Worker (tests, server rendering).
import { buildModel, type Model } from '../domain/analysis';
import type { HeightEstimates } from '../domain/buildings';
import { shadows, sunAt, sunHours, type Day } from '../domain/daylight';
import type { Dataset, LngLat, Rules } from '../domain/types';

export type Req =
  | { k: 'build'; D: Pick<Dataset, 'zoning' | 'plan' | 'osm' | 'todo' | 'streets' | 'roads'>; R: Rules; est: HeightEstimates | null }
  | { k: 'shadows'; day: Day; hour: number; max: boolean }
  | { k: 'sun'; p: LngLat; day: Day };

/** A model without its bins (a class, rebuilt where it is received). */
export type ModelData = Omit<Model, 'bins'>;
/** GeoJSON for the map: blob URLs in the browser (MapLibre parses them off the main thread), objects elsewhere. */
export interface ShadowFCs { hoy: any; max: any | null }

let M: Model | null = null;
const fc = (sc: 'hoy' | 'max', day: Day, hour: number) => ({
  type: 'FeatureCollection',
  features: shadows(M!.B, sc, sunAt(day, hour, [-77.045, -12.095])).map((x) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [x.ring] }, properties: {} })),
});

export function run(q: Req): ModelData | ShadowFCs | { hoy: number; max: number } | null {
  if (q.k === 'build') {
    M = buildModel(q.D as Dataset, q.R, q.est);
    const { bins: _bins, ...rest } = M;
    return rest;
  }
  if (!M) return null;
  if (q.k === 'shadows') {
    const out = (x: object) => (typeof Blob !== 'undefined' && typeof URL.createObjectURL === 'function' && typeof window === 'undefined'
      ? URL.createObjectURL(new Blob([JSON.stringify(x)], { type: 'application/json' })) : x);
    return { hoy: out(fc('hoy', q.day, q.hour)), max: q.max ? out(fc('max', q.day, q.hour)) : null };
  }
  return { hoy: sunHours(q.p, M.bins, 'hoy', q.day), max: sunHours(q.p, M.bins, 'max', q.day) };
}
