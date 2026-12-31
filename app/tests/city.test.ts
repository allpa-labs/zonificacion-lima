import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { centre, crosses, faultOf, ringOf, signedArea, snap, type Pt } from '../src/city/draw.ts';
import { lookAround } from '../src/city/around.ts';
import { besides, effectOf, measureTile, moved, proposalOn, rectangle } from '../src/city/facts.ts';
import { classOf, floorsOf, hundred, lattice, measured, threadOrder, threads } from '../src/city/figures.ts';
import { healthOf } from '../src/city/health.ts';
import { homesAdded, homesIn, homesToday, routeFrom, streetLoads, waysOut } from '../src/city/flow.ts';
import { around, decode, keyOf, toLngLat, toMetres } from '../src/city/grid.ts';
import { cellAt, raster, shadowTop, sunDir, type Vec } from '../src/city/light.ts';
import { FAMILIES, familyOf } from '../src/city/looks.ts';
import { buildingArrays, tagOf } from '../src/city/scene/mesh.ts';
import { StaticCity } from '../src/city/source.ts';
import type { Building, CityIndex, RawTile, Tile } from '../src/city/types.ts';

const dir = new URL('../public/data/city/', import.meta.url), read = (p: string) => JSON.parse(readFileSync(new URL(p, dir), 'utf8'));
const ix: CityIndex = read('index.json');
const block = (x: number, y: number, w: number, d: number, h: number, more: Partial<Building> = {}): Building => ({ r: [x, y, x + w, y, x + w, y + d, x, y + d], how: 0, h, allowed: h, area: w * d, ...more });
const box = { x0: 0, y0: 0, w: 200, h: 200 };

describe('tiles', () => {
  it('turns decimetres into metres and applies the zoning height', () => {
    const raw: RawTile = { b: [{ r: [0, 0, 100, 0, 100, 100, 0, 100], s: 0, h: 60, z: 'RDM', tb: 5 }, { r: [0, 0, 50, 0, 50, 50, 0, 50], s: 2, h: 60, tb: 9 }], r: [], g: [], z: [], t: [] };
    const t = decode(-1, 2, 200, raw, null);
    expect(t.buildings[0]).toMatchObject({ r: [-200, 400, -190, 400, -190, 410, -200, 410], area: 100, h: 6, allowed: 15 });
    expect(t.buildings[1].allowed).toBe(6);   // 25 m²: a shed does not become a tower
  });
  it('never lowers a building that is already above the rule', () => {
    const t = decode(0, 0, 200, { b: [{ r: [0, 0, 100, 0, 100, 100, 0, 100], s: 0, h: 600, tb: 5 }], r: [], g: [], z: [], t: [] }, null);
    expect(t.buildings[0].allowed).toBe(60);
  });
  it('lists what a circle touches, nearest first', () => {
    const k = around(ix, () => true, 100, 100, 150);
    expect(k[0]).toBe('0_0'); expect(k).toHaveLength(9);
    expect(around(ix, () => true, 100, 100, 90)).toEqual(['0_0']);
  });
  it('goes to metres and back', () => { const [a, b] = toLngLat(ix, ...toMetres(ix, -77.03, -12.1)); expect(a).toBeCloseTo(-77.03, 9); expect(b).toBeCloseTo(-12.1, 9); });
  it('published tiles match their index, and facts match their tile', () => {
    for (const [x, y, n] of ix.tiles) {
      const t: RawTile = read(`t/${keyOf(x, y)}.json`), f = read(`f/${keyOf(x, y)}.json`);
      expect(t.b).toHaveLength(n); expect(f.b).toHaveLength(n); expect(f.r).toHaveLength(t.r.length); expect(f.c).toHaveLength(64);
    }
  });
});

describe('source', () => {
  const files: Record<string, unknown> = { 'x/index.json': { ...ix, tiles: [[0, 0, 0]] }, 'x/t/0_0.json': { b: [], r: [], g: [], z: [], t: [] } };
  const serve = (log: string[]) => (async (u: any) => { log.push(u); return { ok: u in files, status: 404, json: async () => files[u] }; }) as unknown as typeof fetch;
  it('asks once per tile, survives missing facts, and skips empty ground', async () => {
    const log: string[] = [], s = new StaticCity('x', 10, serve(log));
    expect((await s.tile('0_0'))!.facts).toBeNull(); await s.tile('0_0');
    expect(await s.tile('9_9')).toBeNull(); expect(log.filter((u) => u.includes('/t/'))).toHaveLength(1);
  });
  it('refuses tiles of another version, and recovers from a failed load', async () => {
    await expect(new StaticCity('x', 10, (async () => ({ ok: true, json: async () => ({ ...ix, v: 99 }) })) as any).index()).rejects.toThrow('version');
    let n = 0; const s = new StaticCity('x', 10, (async () => (n++ > 2 ? { ok: true, json: async () => ix } : { ok: false, status: 500 })) as any, 0);   // three tries, then it says so
    await expect(s.index()).rejects.toThrow('500'); await expect(s.index()).resolves.toBe(ix);
  });
});

describe('light', () => {
  it('casts a shadow as long as the sun angle says', () => {
    const R = raster(box, [block(100, 90, 20, 20, 30)], (b) => b.h), top = new Float32Array(R.nx * R.ny), s = Math.SQRT1_2, east: Vec = [s, 0, s];
    shadowTop(R, east, top);   // sun in the east at 45°: a 30 m building shades 30 m to its west
    expect(top[cellAt(R, 75, 100)]).toBeGreaterThan(0); expect(top[cellAt(R, 65, 100)]).toBeLessThanOrEqual(0); expect(top[cellAt(R, 130, 100)]).toBe(0);
  });
  it('puts the March noon sun almost overhead and to the north', () => { const d = sunDir(3, 21, 12.2); expect(d[2]).toBeGreaterThan(0.97); expect(d[1]).toBeGreaterThan(0); });
  it('measures loss from a taller neighbour and leaves party walls out', () => {
    const a = block(90, 90, 20, 10, 6), t = (n: Building): Tile => ({ x: 0, y: 0, buildings: [a, n], streets: [], greens: [], zones: [], trees: [], facts: null });
    const apart = t(block(90, 106, 20, 14, 6, { allowed: 60 })), f = measureTile(apart, apart.buildings, 200);
    expect(f.b[0][2]).toBeGreaterThan(10); expect(f.b[0][1]).toBeLessThan(f.b[0][0]);
    const none = t(block(90, 106, 20, 14, 6)); expect(measureTile(none, none.buildings, 200).b[0][2]).toBe(0);
  });
  it('a proposal darkens its neighbour and replaces what it stands on', () => {
    const near = [block(-24, 34, 12, 10, 6), block(0, 30, 20, 20, 6)], e = effectOf(proposalOn({ r: rectangle(10, 40, 20, 20) }, 20), near);
    expect([...e.replaced]).toEqual([1]); expect(e.lost.get(0)).toBeGreaterThanOrEqual(1); expect(e.reach).toBeGreaterThan(10); expect(e.reach).toBeLessThan(36);
    expect(rectangle(0, 0, 4, 2, 90).map(Math.round)).toEqual([1, -2, 1, 2, -1, 2, -1, -2]);
  });
  it('follows a tall building to the end of its shadow', () => {
    const west = [100, 200, 300].map((d) => block(-d - 10, -5, 10, 10, 6)), at = (floors: number) => effectOf(proposalOn({ r: rectangle(0, 0, 40, 60) }, floors), west);
    expect(at(30).lost.has(2)).toBe(true); expect(at(30).reach).toBeGreaterThan(290); expect(at(6).lost.has(2)).toBe(false);
  });
  it('compares a proposal with its known neighbours only', () => {
    const p = proposalOn({ r: rectangle(0, 0, 20, 20) }, 8), near = [block(20, 0, 10, 10, 6), block(40, 0, 10, 10, 30), block(20, 20, 10, 10, 6, { how: 2 }), block(150, 0, 10, 10, 60), block(-5, -5, 10, 10, 60)];
    expect(besides(p, near, new Set([4]))).toEqual({ n: 2, floors: 6, taller: 1 });
  });
});

describe('how a building sits', () => {
  const near = [...Array(8)].map((_, k) => block(-60 + (k % 4) * 30, k < 4 ? 30 : -40, 10, 10, 9)), at = (floors: number, z = 'RDM', tb: number | undefined = 6) => { const p = proposalOn({ r: rectangle(0, 5, 24, 20) }, floors), e = effectOf(p, near); return healthOf(p, e, besides(p, near, e.replaced), { z, tb }, !tb ? null : floors <= tb ? 'fits' : 'over'); };
  it('is full when it is like its neighbours, and shrinks as it rises', () => {
    const low = at(3), high = at(24);
    expect(low.scores).toMatchObject({ rule: 100, height: 100 }); expect(low.level).toBe('fits');
    for (const k of ['neighbours', 'open', 'traffic', 'rule', 'height'] as const) { expect(high.scores[k]).toBeLessThanOrEqual(low.scores[k]!); expect(high.scores[k]).toBeGreaterThanOrEqual(0); }
    expect(high.scores).toMatchObject({ rule: 0, height: 13 }); expect(high.weakest).toBe('rule'); expect(high.heaviest).toBe('height'); expect(high.level).toBe('heavy');
  });
  it('says nothing where there is no data', () => {
    const h = at(6, 'ZRE', 0); expect(h.scores.rule).toBeNull(); expect(h.scores.traffic).toBeNull();
    const p = proposalOn({ r: rectangle(0, 0, 9, 9) }, 4), e = effectOf(p, []); expect(e.next).toEqual({ n: 0, lost: 0 }); expect(e.open).toBeGreaterThan(0.5); expect(healthOf(p, e, besides(p, []), null, null)).toMatchObject({ weakest: 'open' });
  });
});

describe('drawing by hand', () => {
  const L: Pt[] = [[0, 0], [20, 0], [20, 10], [10, 10], [10, 20], [0, 20]];
  it('measures, turns and balances a ring', () => {
    expect(signedArea(L)).toBe(300); expect(ringOf([...L].reverse())).toEqual(ringOf(L).slice()); expect(centre([[100, 100], [100, 104], [102, 104], [102, 100]])).toEqual([101, 102]);
    expect(moved({ r: [0, 0, 1, 1], i: [[2, 2]] }, 5, -1)).toEqual({ r: [5, -1, 6, 0], i: [[7, 1]] });
  });
  it('finds a line that runs over itself', () => {
    expect(crosses(L, true)).toBe(false); expect(crosses([[0, 0], [10, 10], [10, 0], [0, 10]], true)).toBe(true); expect(crosses([[0, 0], [10, 10], [10, 0]], false)).toBe(false);
    expect(faultOf(L, 20, 5000)).toBeNull(); expect(faultOf(L, 400, 5000)).toBe('small'); expect(faultOf(L, 20, 200)).toBe('large');
  });
  it('leans to right angles, closes square, and lets go beyond a few degrees', () => {
    const [x, y] = snap([[0, 0], [20, 0]], [20.6, 12]); expect(x).toBeCloseTo(20); expect(y).toBeCloseTo(12, 1);
    const c = snap([[0, 0], [20, 0], [20, 12]], [0.8, 12.4]); expect(c[0]).toBeCloseTo(0); expect(c[1]).toBeCloseTo(12);
    expect(snap([[0, 0], [20, 0]], [25, 12])).toEqual([25, 12]); expect(snap([[0, 0]], [10, 0.5], 0)[1]).toBeCloseTo(0); expect(snap([[0, 0]], [10, 0.5])).toEqual([10, 0.5]);
  });
});

describe('streets', () => {
  it('sends added homes to the avenue, summing on the way, across a tile edge', () => {
    const home = (x: number, y: number) => block(x, y, 10, 10, 6, { allowed: 36, zone: 'RDM' }), one = homesAdded(home(0, 0));
    const T = (x: number, buildings: Building[], streets: Tile['streets']): Tile => ({ x, y: 0, buildings, streets, greens: [], zones: [], trees: [], facts: null });
    const L = streetLoads([T(0, [home(100, 2), home(0, 2)], [{ c: 'residential', p: [0, 0, 100, 0, 200, 0] }]), T(1, [], [{ c: 'residential', p: [200, 0, 300, 0] }, { c: 'primary', p: [300, -50, 300, 0, 300, 50] }])]);
    expect(L[0][0]).toEqual([Math.round(one), Math.round(2 * one)]); expect(L[1][0]).toEqual([Math.round(2 * one)]); expect(L[1][1]).toEqual([0, 0]);
  });
  it('takes one address to its avenue and names the way', () => {
    const t: Tile = { x: 0, y: 0, buildings: [], greens: [], zones: [], trees: [], facts: null, streets: [{ c: 'residential', n: 'Calle Uno', p: [0, 0, 100, 0] }, { c: 'residential', n: 'Calle Dos', p: [100, 0, 100, 50] }, { c: 'primary', n: 'Avenida', p: [50, 50, 100, 50, 150, 50] }] }, w = waysOut([t]);
    expect(routeFrom(w, 2, 3)).toEqual({ p: [[0, 0], [100, 0], [100, 50]], metres: 150, streets: ['Calle Uno', 'Calle Dos'], avenue: 'Avenida' });
    expect(routeFrom(w, 100, 52)).toMatchObject({ metres: 0, avenue: 'Avenida' }); expect(routeFrom(w, 900, 900)).toBeNull();
    expect(homesIn(350, 10, 'RDA')).toBeCloseTo(40); expect(homesIn(350, 10, 'E1')).toBe(0); expect(homesIn(350, 10)).toBe(0);
  });
  it('adds no homes where nobody may live', () => { expect(homesAdded(block(0, 0, 20, 20, 6, { allowed: 30, zone: 'E1' }))).toBe(0); expect(familyOf('ZRP')).toBe('open'); });
});

describe('drawing', () => {
  it('a hundred points keep the shares of the group', () => {
    const m = hundred([...Array(30).fill(block(0, 0, 9, 9, 6)), ...Array(10).fill(block(0, 0, 9, 9, 30))]);
    expect(m).toHaveLength(100); expect(m.filter((p) => p.now === 10)).toHaveLength(25); expect(hundred([])).toEqual([]);
    expect(lattice(m, 'now').match(/<circle/g)).toHaveLength(100);
  });
  it('builds a closed prism with outward walls', () => {
    const { solids } = buildingArrays([block(0, 0, 10, 10, 6, { allowed: 9 })]);
    expect(solids.position).toHaveLength((16 + 4) * 3); expect(solids.index).toHaveLength(30); expect(solids.aN.slice(0, 3)).toEqual([0, -1, 0].map((v) => v)); expect(solids.aH.slice(0, 2)).toEqual([6, 9]);
  });
});

describe('today and allowed', () => {
  const street = { c: 'residential', n: 'Calle Uno', p: [0, 0, 50, 0, 100, 0] }, avenue = { c: 'primary', n: 'Avenida Dos', p: [100, -50, 100, 0, 100, 50] };
  const tile: Tile = { x: 0, y: 0, buildings: [block(0, 5, 20, 20, 6, { zone: 'RDM', allowed: 18 })], streets: [street, avenue], greens: [], zones: [], trees: [], facts: null };
  it('sends the homes of today and the added ones down the same way', () => {
    const b = tile.buildings[0]; expect(homesToday(b) * 2).toBeCloseTo(homesAdded(b));
    const [[today]] = streetLoads([tile], homesToday), [[added]] = streetLoads([tile]);
    expect(today).toEqual([Math.round(homesToday(b)), Math.round(homesToday(b))]); expect(added).toEqual([Math.round(homesAdded(b)), Math.round(homesAdded(b))]);
  });
  it('lists the busiest streets for each', () => {
    const a = lookAround([{ ...tile, streets: [{ ...street, today: [12, 30], added: [0, 0] }] }], 50, 0);
    expect(a.streets).toEqual({ today: [{ n: 'Calle Uno', v: 30, x: 75, y: 0 }], added: [] }); expect(a).toMatchObject({ n: 1, grow: 1, floorsNow: 2, floorsThen: 6, hours: null, dark: null });
  });
  it('draws what would be lost only when asked', () => {
    const list = [{ ...tile.buildings[0], sun: { now: 5, then: 2, lost: 3 } }];
    expect(threads(list, 100, 50, false).match(/<circle/g)).toHaveLength(1); expect(threads(list, 100, 50, true).match(/<circle/g)).toHaveLength(2);
  });
});

describe('pointing', () => {
  const b = (x: Partial<Building>) => ({ how: 0, h: 9, allowed: 36, zone: 'RDM', area: 100, ...x }) as Building;
  it('packs what the shader needs to find a group, and unpacks to the same', () => {
    for (const x of [b({}), b({ zone: undefined }), b({ how: 2 as Building['how'] }), b({ how: 1 as Building['how'], h: 45, allowed: 60, zone: 'CZ' })]) {
      const t = tagOf(x);
      expect(t % 4).toBe(x.how);
      expect(Math.floor(t / 4) % 8).toBe(x.zone ? FAMILIES.indexOf(familyOf(x.zone)) : 7);
      expect(Math.floor(t / 32) % 8).toBe(measured(x) ? classOf(floorsOf(x.h)) : 7);
      expect(Math.floor(t / 256)).toBe(measured(x) ? classOf(floorsOf(x.allowed)) : 7);
    }
  });
  it('keeps threads in the order they are drawn, without unlit buildings', () => {
    const sun = (now: number) => ({ now, then: 1, lost: 0 });
    expect(threadOrder([b({ sun: sun(5) }), b({ sun: sun(0) }), b({}), b({ sun: sun(2) })]).map((x) => x.sun!.now)).toEqual([2, 5]);
  });
});
