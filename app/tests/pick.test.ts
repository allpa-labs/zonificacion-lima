// The quick pick must give exactly the answers of the old one, which walked every loaded building at every step.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { around, decode, toMetres } from '../src/city/grid.ts';
import { PLACES } from '../src/city/lima.ts';
import { along, pickAlong, walk, type V3 } from '../src/city/scene/pick.ts';
import type { Building, CityIndex, RawTile } from '../src/city/types.ts';

const dir = new URL('../public/data/city/', import.meta.url), read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8'));
const ix: CityIndex = read('index.json'), known = new Set(ix.tiles.map(([i, j]) => `${i}_${j}`));
/** Everything the model loads around a place, in the order the scene keeps it. */
const city = (at: [number, number]): Building[] => around(ix, (k) => known.has(k), ...at, 1100).flatMap((k) => { const [x, y] = k.split('_').map(Number); return decode(x, y, ix.size, read(`t/${k}.json`) as RawTile, null).buildings; });
/** A repeatable stream of numbers in 0..1. */
const random = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

describe('picking what is under the pointer', () => {
  for (const place of PLACES.slice(0, 3)) it(`answers as before around ${place.n}`, () => {
    const c = toMetres(ix, ...place.at), list = city(c), r = random(7);
    expect(list.length).toBeGreaterThan(1000);
    let hits = 0, n = 0;
    for (let k = 0; k < 160; k++) {
      // an eye anywhere the controls allow: 900 to 8000 m away, from straight down to 1.3 rad of tilt, any turn
      const dist = 900 + r() * 7100, tilt = r() * 1.3, turn = r() * Math.PI * 2, g = [0, 0.37, 1][k % 3];
      const o: V3 = { x: c[0] + Math.sin(tilt) * Math.sin(turn) * dist, y: c[1] - Math.sin(tilt) * Math.cos(turn) * dist, z: Math.cos(tilt) * dist };
      const gx = c[0] + (r() - 0.5) * 1400, gy = c[1] + (r() - 0.5) * 1400, l = Math.hypot(gx - o.x, gy - o.y, o.z), d: V3 = { x: (gx - o.x) / l, y: (gy - o.y) / l, z: -o.z / l };
      const slow = walk(o, d, g, list), quick = pickAlong(o, d, g, list); n++;
      expect(quick).toEqual(slow); if (slow?.building) hits++;
    }
    expect(hits).toBeGreaterThan(n / 4);   // the test means something only if many rays hit a building
  });
  it('looks at a small share of the city for each ray', () => {
    const c = toMetres(ix, ...PLACES[0].at), list = city(c), o: V3 = { x: c[0] - 2300, y: c[1] - 2350, z: 2250 }, l = Math.hypot(2300, 2350, 2250);
    expect(along(o, { x: 2300 / l, y: 2350 / l, z: -2250 / l }, list).length).toBeLessThan(list.length / 10);
  });
  it('sees nothing looking up', () => { expect(pickAlong({ x: 0, y: 0, z: 10 }, { x: 0, y: 0, z: 1 }, 0, [])).toBeNull(); });
});
