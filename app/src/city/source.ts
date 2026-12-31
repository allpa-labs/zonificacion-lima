// Where tiles come from. The scene only knows this interface, so moving from static files to a server is one new class.
import { decode, keyOf, type Key } from './grid.ts';
import type { Dataset } from '../domain/types.ts';
import type { Services } from './services.ts';
import { VERSION, type CityIndex, type RawFacts, type RawTile, type Tile } from './types.ts';

export type StreetData = Pick<Dataset, 'street_search' | 'addr' | 'districts'>;
export interface CitySource {
  index(): Promise<CityIndex>;
  /** null when the city has nothing there */
  tile(key: Key): Promise<Tile | null>;
  /** streets and house numbers, for the search box */
  streets(): Promise<StreetData>;
  /** schools and the sea */
  services(): Promise<Services>;
}

/** Static files under one base URL. Remembers the most recent tiles; a failed tile is asked for again next time. */
export class StaticCity implements CitySource {
  private ix?: Promise<CityIndex>;
  private known?: Set<Key>;
  private cache = new Map<Key, Promise<Tile | null>>();
  private base: string;
  private keep: number;
  private get: typeof fetch;
  constructor(base: string, keep = 420, get: typeof fetch = (...a) => fetch(...a), /** ms before asking again */ private wait = 400) { this.base = base.replace(/\/?$/, '/'); this.keep = keep; this.get = get; }

  private async json<T>(path: string): Promise<T> {
    for (let k = 0; ; k++) try {
      const r = await this.get(this.base + path);
      if (!r.ok) throw Object.assign(new Error(`${path}: ${r.status}`), { gone: r.status === 404 });
      return (await r.json()) as T;
    } catch (e) {   // a phone loses its signal for a moment: twice more, a little later each time
      if (k === 2 || (e as { gone?: boolean }).gone) throw e;
      await new Promise((ok) => setTimeout(ok, this.wait * 3 ** k));
    }
  }

  index(): Promise<CityIndex> {
    return (this.ix ??= this.json<CityIndex>('index.json').then((ix) => {
      if (ix.v !== VERSION) throw new Error(`city tiles are version ${ix.v}, this page reads ${VERSION}`);
      this.known = new Set(ix.tiles.map(([x, y]) => keyOf(x, y)));
      return ix;
    }).catch((e) => { this.ix = undefined; throw e; }));
  }

  services(): Promise<Services> { return this.json<Services>('services.json'); }
  private names?: Promise<StreetData>;
  streets(): Promise<StreetData> { return (this.names ??= this.json<StreetData>('streets.json').catch((e) => { this.names = undefined; throw e; })); }

  async tile(key: Key): Promise<Tile | null> {
    const ix = await this.index();
    if (!this.known!.has(key)) return null;
    let t = this.cache.get(key);
    if (t) this.cache.delete(key);   // put back below as the most recent
    else {
      const [x, y] = key.split('_').map(Number);
      // a tile may have no measurements, but one whose measurements were lost on the way would give false counts
      t = Promise.all([this.json<RawTile>(`t/${key}.json`), this.json<RawFacts>(`f/${key}.json`).catch((e) => { if (e.gone) return null; throw e; })])
        .then(([raw, facts]) => decode(x, y, ix.size, raw, facts));
      t.catch(() => this.cache.delete(key));
    }
    this.cache.set(key, t);
    if (this.cache.size > this.keep) this.cache.delete(this.cache.keys().next().value!);
    return t;
  }
}
