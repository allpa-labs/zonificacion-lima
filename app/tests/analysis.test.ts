import { describe, expect, it } from 'vitest';
import { buildModel } from '../src/domain/analysis';
import { heightIn, polyArea } from '../src/domain/buildings';
import { limaTime, shadowOf, shadowStep, sunAt, sunHours, sunPosition, shadedShare } from '../src/domain/daylight';
import { flats, perHa, residents } from '../src/domain/crowding';
import { fullDataset, raw } from './fixtures';

const D = fullDataset(), R = raw('rules');
const M = buildModel(D, R, null);
const DEG = 180 / Math.PI;

describe('sun', () => {
  it('stands almost overhead, to the south, at Lima noon on 21 December', () => {
    const s = sunAt('dic', 12, [-77.04, -12.09]);
    expect(s.alt * DEG).toBeGreaterThan(75);
    expect(Math.abs(s.az * DEG - 180)).toBeLessThan(40);
  });
  it('stands lower, to the north, at noon on 21 June', () => {
    const s = sunAt('jun', 12, [-77.04, -12.09]);
    expect(s.alt * DEG).toBeGreaterThan(50); expect(s.alt * DEG).toBeLessThan(58);
    expect(Math.min(s.az, 2 * Math.PI - s.az) * DEG).toBeLessThan(20);
  });
  it('rises in the east and is down at night', () => {
    const am = sunAt('jun', 8, [-77.04, -12.09]);
    expect(am.az * DEG).toBeGreaterThan(45); expect(am.az * DEG).toBeLessThan(90);
    expect(sunAt('jun', 22, [-77.04, -12.09]).alt).toBeLessThan(0);
    expect(shadowStep(sunAt('jun', 22, [-77.04, -12.09]))).toBeNull();
  });
  it('Lima clock time is UTC−5', () => { expect(limaTime('jun', 12).toISOString()).toBe('2026-06-21T17:00:00.000Z'); });
  it('agrees with a known equinox value', () => {
    // 2026-03-20 17:00 UTC is about solar noon in Lima: the sun is about 12° from the zenith
    const s = sunPosition(new Date('2026-03-20T17:08:00Z'), -12.09, -77.04);
    expect(90 - s.alt * DEG).toBeGreaterThan(10); expect(90 - s.alt * DEG).toBeLessThan(14);
  });
});

describe('buildings', () => {
  it('has every outline, with heights from OSM only until the estimates arrive', () => {
    expect(M.B.length).toBe(D.osm.features.length + D.todo!.features.length);
    expect(M.count.osm).toBe(D.osm.features.length);
    expect(M.count.estimado).toBe(0);
  });
  it('uses an estimated height when there is one', () => {
    const f = D.todo!.features[0];
    const M2 = buildModel({ ...D, todo: { ...D.todo!, features: [f] }, osm: { ...D.osm, features: [] } }, R, { [String(f.properties.id)]: 14.2 });
    expect(M2.B[0]).toMatchObject({ src: 'estimado', h: 14.2, floors: 5 });
  });
  it('gives most buildings in residential zones an allowed height', () => {
    const res = M.B.filter((b) => b.res);
    expect(res.length / M.B.length).toBeGreaterThan(0.6);
    expect(res.filter((b) => b.allowedFloors).length / res.length).toBeGreaterThan(0.8);
  });
  it('computes footprints in m²', () => {
    const sq = { type: 'Polygon' as const, coordinates: [[[-77, -12], [-77 + 10 / 108900, -12], [-77 + 10 / 108900, -12 + 10 / 110540], [-77, -12 + 10 / 110540], [-77, -12]]] as any };
    expect(polyArea(sq)).toBeCloseTo(100, -0.5);
  });
});

describe('daylight', () => {
  const tall = M.B.filter((b) => b.src === 'osm').sort((a, b) => b.h - a.h)[0];
  it('a taller building casts a longer shadow, away from the sun', () => {
    const sun = sunAt('jun', 9, tall.c), step = shadowStep(sun)!;
    const s1 = shadowOf(tall, 10, step)!, s2 = shadowOf(tall, 60, step)!;
    const w = (s: any) => s._b[2] - s._b[0] + s._b[3] - s._b[1];
    expect(w(s2)).toBeGreaterThan(w(s1));
    // morning sun is in the east, so the shadow reaches west of the building
    expect(s2._b[0]).toBeLessThan(tall._b[0]);
  });
  it('what zoning allows never gives more sun than today', () => {
    const p = tall.c.map((x, i) => x + (i ? -0.0006 : 0.0006)) as [number, number];
    const hoy = sunHours(p, M.bins, 'hoy', 'jun'), max = sunHours(p, M.bins, 'max', 'jun');
    expect(hoy).toBeGreaterThan(0); expect(hoy).toBeLessThanOrEqual(13);
    expect(max).toBeLessThanOrEqual(hoy);
    const sun = sunAt('jun', 9, p);
    expect(shadedShare(p, M.bins, 'max', sun)!).toBeGreaterThanOrEqual(shadedShare(p, M.bins, 'hoy', sun)!);
  });
  it('the scenario height is at least today', () => { for (const b of M.B.slice(0, 200)) expect(heightIn(b, 'max')).toBeGreaterThanOrEqual(heightIn(b, 'hoy')); });
});

describe('crowding and traffic', () => {
  it('counts more residents at what zoning allows', () => {
    const hoy = M.grid.cells.reduce((a, c) => a + c.hoy, 0), max = M.grid.cells.reduce((a, c) => a + c.max, 0);
    expect(hoy).toBeGreaterThan(1000); expect(max).toBeGreaterThan(hoy);
    expect(M.B.reduce((a, b) => a + residents(b, 'hoy', M.K), 0)).toBeCloseTo(hoy, 3);
    expect(perHa(100, 100)).toBe(100);
  });
  it("scales today's residents to the census, and counts half of commercial floor area as housing", () => {
    const Rc = { ...R, impact: { ...R.impact, mixed_share: 0.5, census: { n: 261323 } } };
    const Mc = buildModel(D, Rc, null);
    expect(Mc.grid.cells.reduce((a, c) => a + c.hoy, 0)).toBeCloseTo(261323, 0);
    const cz = Mc.B.find((b) => b.zone === 'CZ' && b.floors)!, rd = { ...cz, zone: 'RDM' };
    expect(flats(rd, 'hoy', Mc.K)).toBeCloseTo(2 * flats(cz, 'hoy', Mc.K), 6);
  });
  it('sends every generated trip to an avenue', () => {
    const gen = M.B.reduce((a, b) => a + flats(b, 'hoy', M.K) * 0.4, 0);
    const out = M.flows.exitHoy.reduce((a, x) => a + x, 0);
    expect(out).toBeGreaterThan(gen * 0.97); expect(out).toBeLessThanOrEqual(gen + 1e-6);
    expect(M.flows.max.reduce((a, x) => a + x, 0)).toBeGreaterThan(M.flows.hoy.reduce((a, x) => a + x, 0));
  });
});

describe('traffic by hour', async () => {
  const { hourFactor } = await import('../src/domain/traffic');
  const P = { by_hour: { '7': 0.9, '8': 1, '9': 0.7, '22': 0.25 }, peak_trips_per_car: 0.4 };
  it('is 1 at the busiest hour and scales the others, interpolating between hours', () => {
    expect(hourFactor(P, 8)).toBe(1);
    expect(hourFactor(P, 7)).toBeCloseTo(0.9);
    expect(hourFactor(P, 8.5)).toBeCloseTo(0.85);
    expect(hourFactor({ peak_trips_per_car: 0.4 }, 15)).toBe(1);
    expect(hourFactor(P, 3)).toBe(0);
  });
  it('the published profile peaks in the morning and the evening', () => {
    const T = raw('rules').traffic ?? {};
    const pub = JSON.parse(require('node:fs').readFileSync('public/data/rules.json', 'utf8')).traffic;
    expect(hourFactor(pub, 8)).toBe(1); expect(hourFactor(pub, 18)).toBeGreaterThan(hourFactor(pub, 12)); expect(T).toBeDefined();
  });
});
