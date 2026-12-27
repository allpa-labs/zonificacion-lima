// Where tiles come from. The scene only knows this interface, so moving from static files to a server is one new class.
import { decode, keyOf, type Key } from './grid.ts';
import type { Dataset } from '../domain/types.ts';
import { VERSION, type CityIndex, type RawFacts, type RawTile, type Tile } from './types.ts';

export type StreetData = Pick<Dataset, 'street_search' | 'addr' | 'districts'>;
export interface CitySource {
  index(): Promise<CityIndex>;
  /** null when the city has nothing there */
  tile(key: Key): Promise<Tile | null>;
  /** streets and house numbers, for the search box */
  streets(): Promise<StreetData>;
}

/** Static files under one base URL. Remembers the most recent tiles; a failed tile is asked for again next time. */
export class StaticCity implements CitySource {
  private ix?: Promise<CityIndex>;
  private known?: Set<Key>;
  private cache = new Map<Key, Promise<Tile | null>>();
  private base: string;
  private keep: number;
  private get: typeof fetch;
  constructor(base: string, keep = 160, get: typeof fetch = (...a) => fetch(...a)) { this.base = base.replace(/\/?$/, '/'); this.keep = keep; this.get = get; }

  private async json<T>(path: string): Promise<T> {
    const r = await this.get(this.base + path);
    if (!r.ok) throw new Error(`${path}: ${r.status}`);
    return r.json() as Promise<T>;
  }

  index(): Promise<CityIndex> {
    return (this.ix ??= this.json<CityIndex>('index.json').then((ix) => {
      if (ix.v !== VERSION) throw new Error(`city tiles are version ${ix.v}, this page reads ${VERSION}`);
      this.known = new Set(ix.tiles.map(([x, y]) => keyOf(x, y)));
      return ix;
    }).catch((e) => { this.ix = undefined; throw e; }));
  }

  private names?: Promise<StreetData>;
  streets(): Promise<StreetData> { return (this.names ??= this.json<StreetData>('streets.json').catch((e) => { this.names = undefined; throw e; })); }

  async tile(key: Key): Promise<Tile | null> {
    const ix = await this.index();
    if (!this.known!.has(key)) return null;
    let t = this.cache.get(key);
    if (t) this.cache.delete(key);   // put back below as the most recent
    else {
      const [x, y] = key.split('_').map(Number);
      // the city can be drawn without its measurements, not without its geometry
      t = Promise.all([this.json<RawTile>(`t/${key}.json`), this.json<RawFacts>(`f/${key}.json`).catch(() => null)])
        .then(([raw, facts]) => decode(x, y, ix.size, raw, facts));
      t.catch(() => this.cache.delete(key));
    }
    this.cache.set(key, t);
    if (this.cache.size > this.keep) this.cache.delete(this.cache.keys().next().value!);
    return t;
  }
}
