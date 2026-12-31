// Writes on every tile what the rules say about each building and block beyond the zone's own number:
//   e  the limit is our estimate, because the district's height plan is not published
//   x  this district's rules are not written down yet
//   g  floors that fit on the lot the building seems to have, when that is not the zone's figure for an ordinary lot
//   node scripts/city-law.ts      after build_city_tiles.py and enrich_city_tiles.py, before `npm run city`. Safe to run twice.
import { readFileSync, writeFileSync } from 'node:fs';
import { context } from '../src/domain/engine.ts';
import { indexDataset } from '../src/domain/dataset.ts';
import { decode, keyOf, SMALLEST_LOT, toLngLat } from '../src/city/grid.ts';
import { homesToday } from '../src/city/flow.ts';
import { inShape } from '../src/city/light.ts';
import { fits } from '../src/city/lot.ts';
import type { CityIndex, RawTile } from '../src/city/types.ts';

const data = new URL('../public/data/', import.meta.url), dir = new URL('city/', data);
const read = (p: string, at = dir) => JSON.parse(readFileSync(new URL(p, at), 'utf8'));
const D = indexDataset(read('data.json', data)), R = read('rules.json', data), ix: CityIndex = read('index.json');
const count = { buildings: 0, limited: 0, estimated: 0, uncoded: 0, lower: 0, higher: 0 }; let homes = 0;

for (const [x, y] of ix.tiles) {
  const path = `t/${keyOf(x, y)}.json`, raw: RawTile = read(path), t = decode(x, y, ix.size, raw, null);
  const mark = (o: { e?: 1; x?: 1 }, c: ReturnType<typeof context>) => { delete o.e; delete o.x; const f = c.zf?.properties; if (f?.tf === 'estimate' && c.plan == null) o.e = 1; if (f && (f.rb === 'OTHER' || !R.rulebooks[f.rb])) o.x = 1; };
  const at = (p: [number, number]) => context(D, R, toLngLat(ix, ...p), true);
  t.zones.forEach((z, k) => mark(raw.z[k], at(within(z.r, z.i))));
  t.buildings.forEach((b, k) => {
    const o = raw.b[k]; delete o.g; if (!b.zone) return;
    const c = at(within(b.r, b.i)); mark(o, c); count.buildings++; if (o.x) count.uncoded++;
    if (['San Isidro', 'Jesús María', 'Magdalena del Mar'].includes(c.d)) homes += homesToday(b);
    if (!o.tb) return; count.limited++; if (o.e) count.estimated++;
    if (b.area <= SMALLEST_LOT) return;
    const g = fits(R, c, b, b.area, o.tb); if (g !== null && g !== o.tb) { o.g = g; if (g < o.tb) count.lower++; else count.higher++; }
  });
  writeFileSync(new URL(path, dir), JSON.stringify(raw));
}
/** People in each home of our estimate, so that the three districts add up to their census. */
ix.people = Math.round((100 * R.impact.census.n) / homes) / 100;
writeFileSync(new URL('index.json', dir), JSON.stringify(ix));
console.log(count, 'people per estimated home', ix.people);

/** A point inside a ring: its middle, or the middle of the widest gap on the line through it. */
function within(r: number[], holes?: number[][]): [number, number] {
  const n = r.length / 2; let x = 0, y = 0; for (let i = 0; i < r.length; i += 2) { x += r[i] / n; y += r[i + 1] / n; } if (inShape({ r, i: holes }, x, y)) return [x, y];
  const cuts: number[] = []; for (const q of [r, ...(holes ?? [])]) for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if (q[i + 1] > y !== q[j + 1] > y) cuts.push(((q[j] - q[i]) * (y - q[i + 1])) / (q[j + 1] - q[i + 1]) + q[i]);
  cuts.sort((a, b) => a - b); let best: [number, number] = [x, y], wide = 0; for (let i = 0; i + 1 < cuts.length; i += 2) if (cuts[i + 1] - cuts[i] > wide) { wide = cuts[i + 1] - cuts[i]; best = [(cuts[i] + cuts[i + 1]) / 2, y]; } return best;
}
