// Floors that a reader counted. They are kept in this browser and laid over the tiles as they load, so the model shows
// them at once. Nothing is sent anywhere: the way to share a count is OpenStreetMap.
import { grownTo, type Key } from './grid.ts';
import type { Services } from './services.ts';
import type { StreetData, CitySource } from './source.ts';
import { FLOOR, How, type Building, type CityIndex, type Tile } from './types.ts';

const KEY = 'alto.conteos';
export const MOST_FLOORS = 60;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

/** Give a building the floors somebody counted. What was measured on its old height no longer holds. */
export function recount(b: Building, floors: number, lot: number): void {
  const h = floors * FLOOR;
  b.h = h; b.allowed = b.fits && b.area > lot ? grownTo(h, b.fits) : h; b.how = How.counted; b.mine = true; b.first = false; b.sun = undefined;
}

export class Counts {
  private all: Record<string, number> = {};
  private store: Store | null;
  constructor(store: Store | null) {
    this.store = store;
    try { const v = JSON.parse(store?.getItem(KEY) ?? '{}'); for (const k in v) if (Number.isInteger(v[k]) && v[k] >= 1 && v[k] <= MOST_FLOORS) this.all[k] = v[k]; } catch { /* unreadable: start again */ }
  }
  get size() { return Object.keys(this.all).length; }
  of(b: Building): number | undefined { return b.osm === undefined ? undefined : this.all[b.osm]; }
  /** False when the browser could not keep it: it holds until the page closes. */
  keep(osm: number, floors: number): boolean { this.all[osm] = floors; try { if (!this.store) return false; this.store.setItem(KEY, JSON.stringify(this.all)); return true; } catch { return false; } }
}

/** The same city, with those floors on it. */
export class CountedCity implements CitySource {
  private from: CitySource; private counts: Counts; private lot: number; private done = new WeakSet<Tile>();
  constructor(from: CitySource, counts: Counts, /** m² under which a building keeps its height */ lot: number) { this.from = from; this.counts = counts; this.lot = lot; }
  index(): Promise<CityIndex> { return this.from.index(); }
  streets(): Promise<StreetData> { return this.from.streets(); }
  services(): Promise<Services> { return this.from.services(); }
  async tile(key: Key): Promise<Tile | null> {
    const t = await this.from.tile(key);
    if (t && !this.done.has(t)) { this.done.add(t); for (const b of t.buildings) { const n = this.counts.of(b); if (n) recount(b, n, this.lot); } }
    return t;
  }
}
