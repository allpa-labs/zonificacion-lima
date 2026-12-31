// One lot, one answer: the 3D model reads the rules with the engine of the main map.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { indexDataset } from '../src/domain/dataset';
import { assess, context, streetDoubt } from '../src/domain/engine';
import { lotUnder, width } from '../src/city/lot';
import { sharedAround, WATER } from '../src/city/services';
import { fitOn, judge, lawAt, quiet, type Books } from '../src/preview/law';
import { impact } from '../src/domain/impact';
import { tail } from '../src/preview/ui/Search';
import { asksFor, read } from '../src/preview/link';
import type { LngLat } from '../src/domain/types';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../public/data/${f}`, import.meta.url), 'utf8'));
const B: Books = { D: indexDataset(load('data.json')), R: load('rules.json') };
/** points inside zones of the three districts, spread over the file */
const points: LngLat[] = B.D.zoning.features.filter((_: any, i: number) => i % 37 === 0).flatMap((f: any) => { const r = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]; return [[(r[0][0] + r[1][0] + r[2][0]) / 3, (r[0][1] + r[1][1] + r[2][1]) / 3] as LngLat]; });

describe('the rule of one place', () => {
  it('gives the range of the main map', () => {
    let n = 0; for (const p of points) { const l = lawAt(B, p), o = assess(B.D, B.R, context(B.D, B.R, p, true), {}, null).o; expect([l.lo, l.hi]).toEqual([o.lo, o.hi]); if (l.lo != null) n++; }
    expect(n).toBeGreaterThan(15);
  });
  it('never says that a building fits above the highest figure, or breaks the rule below the lowest', () => {
    for (const p of points) { const l = lawAt(B, p); if (l.lo == null || l.doubt) continue; const top = Math.max(l.top ?? 0, l.upTo ?? 0, l.hi!); expect(judge(B, l, top + 20, 400)!.fit).toBe('over'); expect(judge(B, l, top + 20, 30)!.fit).toBe('over'); expect(judge(B, l, 1, 400)!.fit).not.toBe('over'); }
  });
  it('asks for more lot than the building covers, and fits no fewer floors on a bigger one', () => {
    for (const p of points) { const l = lawAt(B, p); if (l.lo == null) continue; expect(lotUnder(B.R, l.c, 200)).toBeGreaterThanOrEqual(200); const a = fitOn(B, l.c, 150).floors ?? 0, z = fitOn(B, l.c, 900).floors ?? 0; expect(z).toBeGreaterThanOrEqual(a); }
  });
  it('never tells missing data as a rule', () => {
    expect(quiet({ z: 'RDM', d: 'Miraflores', x: 1 }).value).toBe('No tenemos esta regla'); expect(quiet(null).value).toBe('Sin datos aquí'); expect(quiet(null, { street: 'Av. Brasil', district: 'Jesús María' }).value).toBe('Es una calle');
  });
  it('says when the street width of Jesús María could change the height, and only then', () => {
    const at = (p: LngLat) => lawAt(B, p), cuba: LngLat = [-77.0409, -12.07485];
    expect(at(cuba).street).toContain('20 m de ancho'); expect(streetDoubt(B.R, at(cuba).c, { w: 31 })).toBeNull();
    for (const p of points) { const l = at(p); if (l.c.d !== 'Jesús María' || l.lo == null) expect(l.street).toBeNull(); }
  });
  it('measures the narrow side of a building', () => expect(width({ r: [0, 0, 30, 0, 30, 8, 0, 8] }, 240)).toBeCloseTo(8));
});

describe('what a neighbourhood shares', () => {
  it('counts the park within reach once, and water for new homes only', () => {
    const park = { k: 'park', r: [-20, -20, 20, -20, 20, 20, -20, 20] }, t = { greens: [park, { ...park, k: 'pitch' }, park] } as any, s = sharedAround([t], [], 2, { schools: [[300, 0, 'A'], [900, 0, 'B'], [100, 0, 'C']], sea: [] }, 0, 0);
    expect(s.park).toBe(1600); expect(s.schools!.map((k) => k.n)).toEqual(['C', 'A']); expect(s.water).toBe(0); expect(WATER).toBe(155);
  });
});

describe('where the rules are thin', () => {
  it('asks a small lot in Magdalena for the minimum of its table', () => {
    const l = lawAt(B, [-77.066801, -12.091226], 10); expect(judge(B, l, 10, 77)!.fit).toBe('depends'); expect(judge(B, l, 10, 400)!.fit).toBe('fits'); expect(fitOn(B, l.c, 200)).toMatchObject({ floors: null, small: 350 });
  });
  it('names a front without a figure as an approximation, not as a missing rule nor as the rule', () => {
    const l = lawAt(B, [-77.053375, -12.107688], 7); expect(l.loose).toBe(7); expect(judge(B, l, 7, 200)!.fit).toBe('guess'); expect(judge(B, l, 12, 200)!.fit).toBe('depends');
  });
});

describe('one count of homes', () => {
  it('is the same on both pages for the same lot and floors', () => {
    let n = 0; for (const p of points) { const l = lawAt(B, p), f = fitOn(B, l.c, 300); if (!f.floors) continue; const a = assess(B.D, B.R, l.c, { lot: 300 }, f.floors + 1), m = impact(B.D, B.R, l.c, a.o, null, { lot: 300 }, { ...a, ref: null })!; if (m.base !== f.floors) continue; expect(m.a.x).toBe(f.homes); n++; } expect(n).toBeGreaterThan(8);
  });
});

describe('search', () => {
  it('reads a district written after the street', () => { expect(tail('jr tarapaca magdalena', 'Magdalena del Mar')).toBe('jr tarapaca'); expect(tail('Jr. Tarapacá 350, Magdalena del Mar', 'Magdalena del Mar')).toBe('jr. tarapaca 350'); expect(tail('av jesus maria', 'Jesús María')).toBeNull(); });
});

describe('links', () => {
  it('open on the scene they name, with no guide over it, and refuse a drawing without ground', () => {
    expect(asksFor(read('?capa=luz'))).toBe(true); expect(asksFor(read('?dia=jun'))).toBe(true); expect(asksFor(read(''))).toBe(false);
  });
});
