// Residents per building and per 100 m cell, today and at what zoning allows (same constants as the impact card).
import { floorsIn, type Building, type Scenario } from './buildings';
import { KX, KY } from './geometry';
import type { LngLat, Rules } from './types';

export interface ImpactK {
  flat_m2: number; saleable: number; people_per_flat: number; cars_per_flat: number;
  /** share of floor area that is housing in commercial zones (CV, CZ, CM) */
  mixed_share: number;
  /** scale that makes today's residents add up to the census (1 when there is none) */
  calib: number;
}
export const DEFAULT_K: ImpactK = { flat_m2: 70, saleable: 0.8, people_per_flat: 3, cars_per_flat: 1, mixed_share: 1, calib: 1 };
export const impactK = (R?: Rules): ImpactK => {
  const I = R?.impact ?? {};
  const pick = (k: keyof ImpactK) => (typeof I[k] === 'number' ? I[k] : DEFAULT_K[k]);
  return { flat_m2: pick('flat_m2'), saleable: pick('saleable'), people_per_flat: pick('people_per_flat'), cars_per_flat: pick('cars_per_flat'), mixed_share: pick('mixed_share'), calib: 1 };
};
const COMMERCIAL = /^C/;

/** Flats in a building: floors × footprint × saleable share / flat size, times the housing share of its zone and the
 *  census calibration. Only where people can live. Fractional: summed over many buildings. */
export function flats(b: Building, s: Scenario, K: ImpactK = DEFAULT_K): number {
  if (!b.res) return 0;
  const share = b.zone && COMMERCIAL.test(b.zone) ? K.mixed_share : 1;
  return ((floorsIn(b, s) * b.area * K.saleable) / K.flat_m2) * share * K.calib;
}

/** The scale that makes today's residents add up to `census` people. */
export function calibrate(B: Building[], K: ImpactK, census: number | null | undefined): number {
  if (!census) return 1;
  const raw = B.reduce((a, b) => a + flats(b, 'hoy', { ...K, calib: 1 }) * K.people_per_flat, 0);
  return raw > 0 ? census / raw : 1;
}
export const residents = (b: Building, s: Scenario, K: ImpactK = DEFAULT_K) => flats(b, s, K) * K.people_per_flat;

export interface Cell { i: number; j: number; ring: LngLat[]; hoy: number; max: number; unknown: number; n: number }
export interface Grid { cells: Cell[]; size: number; origin: LngLat }

/** Residents summed on a square grid of `size` metres. `unknown` counts buildings with no height today. */
export function crowdGrid(B: Building[], K: ImpactK = DEFAULT_K, size = 100, origin: LngLat = [-77.09, -12.12]): Grid {
  const kx = KX(origin), m = new Map<string, Cell>();
  for (const b of B) {
    if (!b.res) continue;
    const i = Math.floor(((b.c[0] - origin[0]) * kx) / size), j = Math.floor(((b.c[1] - origin[1]) * KY) / size), k = i + ':' + j;
    let c = m.get(k);
    if (!c) {
      const x0 = origin[0] + (i * size) / kx, y0 = origin[1] + (j * size) / KY, x1 = x0 + size / kx, y1 = y0 + size / KY;
      m.set(k, (c = { i, j, ring: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]], hoy: 0, max: 0, unknown: 0, n: 0 }));
    }
    c.hoy += residents(b, 'hoy', K); c.max += residents(b, 'max', K); c.n++;
    if (b.src === 'none') c.unknown++;
  }
  return { cells: [...m.values()], size, origin };
}
/** Residents per hectare in a cell. */
export const perHa = (n: number, size: number) => (n * 10000) / (size * size);

export function cellAt(G: Grid, p: LngLat): Cell | null {
  const kx = KX(G.origin), i = Math.floor(((p[0] - G.origin[0]) * kx) / G.size), j = Math.floor(((p[1] - G.origin[1]) * KY) / G.size);
  return G.cells.find((c) => c.i === i && c.j === j) ?? null;
}
