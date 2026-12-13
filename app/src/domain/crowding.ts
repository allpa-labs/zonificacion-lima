// Residents per building and per 100 m cell, today and at what zoning allows (same constants as the impact card).
import { floorsIn, type Building, type Scenario } from './buildings';
import { KX, KY } from './geometry';
import type { LngLat, Rules } from './types';

export interface ImpactK { flat_m2: number; saleable: number; people_per_flat: number; cars_per_flat: number }
export const DEFAULT_K: ImpactK = { flat_m2: 70, saleable: 0.8, people_per_flat: 3, cars_per_flat: 1 };
export const impactK = (R?: Rules): ImpactK => ({ ...DEFAULT_K, ...(R?.impact ?? {}) });

/** Flats in a building: floors × footprint × saleable share / flat size. Only where people can live. */
export function flats(b: Building, s: Scenario, K: ImpactK = DEFAULT_K): number {
  if (!b.res) return 0;
  return Math.floor((floorsIn(b, s) * b.area * K.saleable) / K.flat_m2);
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
