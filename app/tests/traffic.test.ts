import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Cars, Kind } from '../src/city/cars.ts';
import { carsOf, homesAdded, pour, rough, startsOf, streetLoads, waysOut } from '../src/city/flow.ts';
import { carRange, pack, speedOf, stretches, THROUGH, type RoadFile } from '../src/city/roads.ts';
import { carStreets, trafficAt } from '../src/map/layers/traffic.ts';

const F: RoadFile = JSON.parse(readFileSync('public/data/roads.json', 'utf8'));
const home = (x: number, y: number) => ({ r: [x, y, x + 10, y, x + 10, y + 10, x, y + 10], h: 0, allowed: 30, area: 700, zone: 'RDM', how: 0 }) as any;

describe('ways out', () => {
  // a block: avenue along the south, two side streets up to it, joined at the north
  const side = (o?: 1) => [{ c: 'primary', n: 'Avenida', p: [0, 0, 100, 0] }, { c: 'residential', n: 'Oeste', o, p: [0, 0, 0, 100] }, { c: 'residential', n: 'Norte', p: [0, 100, 100, 100] }, { c: 'residential', n: 'Este', p: [100, 0, 100, 100] }];
  const at = (o: 1 | undefined, way: 'out' | 'in') => { const t = [{ streets: side(o), buildings: [home(0, 100)] }], w = waysOut(t, way); return pour(w, startsOf(w, t, homesAdded))[0].map((s) => Math.round(s[0])); };
  it('splits between ways of similar length and favours the shorter', () => { const [, w, , e] = at(undefined, 'out'); expect(w + e).toBe(80); expect(w).toBeGreaterThan(e); });
  it('never drives out against a one-way sign, and may come home along it', () => {
    expect(at(1, 'out')).toEqual([0, 0, 80, 80]);   // Oeste only goes north, away from the avenue
    expect(at(1, 'in')[1]).toBeGreaterThan(40);
  });
  it('does not send a home at the top of the cliff down to the beach road', () => {
    const w = waysOut([{ streets: [...side(), { c: 'trunk', n: 'Circuito de Playas', p: [0, 130, 100, 130] }] }]); expect(w.Y[w.nearest(0, 125)]).toBe(100);
  });
  it('loses nobody on the way', () => {
    const t = [{ streets: side(), buildings: [home(0, 100), home(100, 100), home(50, 100)] }], l = streetLoads(t)[0];
    expect(l[1][0] + l[3][0]).toBeGreaterThanOrEqual(238); expect(l[1][0] + l[3][0]).toBeLessThanOrEqual(242);
  });
});

describe('ranges', () => {
  it('says two figures at most', () => { expect([3.4, 27, 183, 1234, 15679].map(rough)).toEqual([3, 30, 180, 1200, 16000]); expect(carsOf(100)).toEqual([20, 40]); });
  it('widens once homes are added', () => { const [a, b] = carRange(100), [c, d] = carRange(100, 100, 0.5); expect(d - c).toBeGreaterThan(b - a); });
  it('packs and unpacks the homes on a street', () => {
    const h = pack([[0, 5, 5], [0, 4, 4], [0, 1, 2], [0, 0, 0]]); expect(h).toEqual([1, 5, 4, 1, 0, 2, 5, 4, 2, 0]);
    expect(stretches({ c: 'residential', p: [0, 0, 1, 0, 2, 0, 3, 0], h })).toEqual([{ a: 0, b: 1, today: [0, 0], added: [0, 0] }, { a: 1, b: 2, today: [5, 4], added: [1, 0] }, { a: 2, b: 3, today: [5, 4], added: [2, 0] }]);
  });
});

describe('streets of Lima', () => {
  it('counts the homes of the census, and knows which way streets run', () => {
    expect(F.homes[0]).toBeGreaterThan(86000); expect(F.homes[0]).toBeLessThan(88000); expect(F.roads.filter((r) => r.o).length / F.roads.length).toBeGreaterThan(0.5);
  });
  it('a point on Javier Prado gives a speed and no number of cars; a side street gives a range', () => {
    const r = F.roads.find((q) => q.n === 'Avenida Javier Prado Oeste')!, ll = (q: number[]): [number, number] => [F.origin[0] + q[0] / 10 / F.scale[0], F.origin[1] + q[1] / 10 / F.scale[1]];
    expect(trafficAt(F, ll(r.p), 'out')).toMatchObject({ avenue: true, speed: speedOf(r.n) });
    const s = F.roads.find((q) => !THROUGH.has(q.c) && q.c !== 'service' && q.h && q.h[1] > 200)!, i = s.h![0], n = trafficAt(F, [0, 1].map((k) => (ll(s.p.slice(i * 2))[k] + ll(s.p.slice(i * 2 + 2))[k]) / 2) as [number, number], 'out')!;
    expect(n.avenue).toBe(false); expect(n.today[1]).toBeGreaterThan(n.today[0]);
  });
});

describe('moving cars', () => {
  let C: Cars; const speed = new Map<string, number>();
  beforeAll(() => {
    C = new Cars(carStreets(F, 'out', false), 'out');
    const sum = new Map<string, [number, number]>();
    for (let i = 0; i < 40; i++) { C.step(5); for (const L of (C as any).lanes) { const q = sum.get(L.name) ?? [0, 0]; for (const v of L.v) { q[0] += v; q[1]++; } sum.set(L.name, q); } }
    for (const [k, [v, n]] of sum) speed.set(k, (v / n) * 3.6);
  });
  it('run about as slowly as measured where somebody has measured', () => {
    for (const n of ['Avenida Javier Prado Oeste', 'Avenida Javier Prado Este', 'Avenida de La Marina']) { const m = speedOf(n)!; expect(speed.get(n), n).toBeGreaterThan(m.mean[0] - 5); expect(speed.get(n), n).toBeLessThan(m.mean[1] + 5); }
  });
  it('never pass through each other', () => { for (const L of (C as any).lanes) for (let i = 1; i < L.n; i++) expect(L.s[i]).toBeGreaterThanOrEqual(L.s[i - 1]); });
  it('side streets hold as many cars as the model expects, and no more', () => {
    let due = 0; for (const s of carStreets(F, 'out', false)) s.load!.forEach((h, i) => { due += h * Math.hypot(s.p[i * 2 + 2] - s.p[i * 2], s.p[i * 2 + 3] - s.p[i * 2 + 1]); });
    due = (due * 0.28) / 3600 / 5.6; expect(C.moving.homes).toBeGreaterThan(due * 0.75); expect(C.moving.homes).toBeLessThan(due * 1.5);
  });
  it('come home in the evening: they end at the door, not at the avenue', () => {
    const s = [{ c: 'primary', p: [0, 0, 500, 0] }, { c: 'residential', p: [0, 0, 0, 400], load: [4000], extra: [4000] }], up = (way: 'out' | 'in') => { const c = new Cars(s, way); return Array.from({ length: c.count }, (_, i) => i).filter((i) => c.data[i * 4 + 3] >= Kind.home).map((i) => Math.sign(Math.sin(c.data[i * 4 + 2]))); };
    const out = up('out'), home = up('in'); expect(out.length).toBeGreaterThan(5); expect(out.every((v) => v === -1)).toBe(true); expect(home.length).toBeGreaterThan(5); expect(home.every((v) => v === 1)).toBe(true);
  });
});
