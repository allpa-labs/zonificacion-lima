// Measures every city tile and writes app/public/data/city/f/ and streets.json. Runs the same code as the page.
//   node scripts/city-facts.ts            all tiles, one worker per core
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, workerData } from 'node:worker_threads';
import { measureTile } from '../src/city/facts.ts';
import { homesAdded, homesToday, streetLoads } from '../src/city/flow.ts';
import { decode, keyOf } from '../src/city/grid.ts';
import type { CityIndex, Tile } from '../src/city/types.ts';

const dir = new URL('../public/data/city/', import.meta.url);
const read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8'));
const ix: CityIndex = read('index.json');

// neighbours stay in one worker, so each file is read about once
const slice = (part: number, n: number) => ({ a: Math.floor((part * ix.tiles.length) / n), z: Math.floor(((part + 1) * ix.tiles.length) / n) });

if (isMainThread) {
  rmSync(new URL('f', dir), { recursive: true, force: true });
  mkdirSync(new URL('f', dir));
  const n = availableParallelism();
  const tiles = ix.tiles.map(([x, y]) => decode(x, y, ix.size, read(`t/${keyOf(x, y)}.json`), null)), added = streetLoads(tiles, homesAdded), today = streetLoads(tiles, homesToday);
  await Promise.all(Array.from({ length: n }, (_, part) => new Promise<void>((ok, no) => {
    new Worker(new URL(import.meta.url), { workerData: { ...slice(part, n), added: added.slice(slice(part, n).a, slice(part, n).z), today: today.slice(slice(part, n).a, slice(part, n).z) } }).on('error', no).on('exit', (c) => (c ? no(new Error(`worker ${part} stopped with ${c}`)) : ok()));
  })));
  // the search box needs a small part of the map's data: street names with their boxes, house numbers, district outlines
  const all = JSON.parse(readFileSync(new URL('../data.json', dir), 'utf8')), addr = JSON.parse(readFileSync(new URL('../addresses.json', dir), 'utf8'));
  writeFileSync(new URL('streets.json', dir), JSON.stringify({ street_search: all.street_search, districts: all.districts, addr }));
  console.log(ix.tiles.length, 'tiles measured');
} else {
  const { a, z, added, today } = workerData as { a: number; z: number; added: number[][][]; today: number[][][] }, brief = (legs: number[][]) => legs.map((s) => (s.some(Boolean) ? s : []));
  const known = new Set(ix.tiles.map(([x, y]) => keyOf(x, y))), cache = new Map<string, Tile>();
  const tile = (x: number, y: number): Tile | null => {
    const k = keyOf(x, y);
    if (!known.has(k)) return null;
    if (!cache.has(k)) cache.set(k, decode(x, y, ix.size, read(`t/${k}.json`), null));
    return cache.get(k)!;
  };
  for (const [i, [x, y]] of ix.tiles.slice(a, z).entries()) {
    const near = [-1, 0, 1].flatMap((dx) => [-1, 0, 1].flatMap((dy) => tile(x + dx, y + dy)?.buildings ?? []));
    writeFileSync(new URL(`f/${keyOf(x, y)}.json`, dir), JSON.stringify({ ...measureTile(tile(x, y)!, near, ix.size), r: brief(added[i]), n: brief(today[i]) }));
  }
}
