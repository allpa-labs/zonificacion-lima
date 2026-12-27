import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { effectOf, footprint, measureTile } from '../src/city/facts.ts';
import { hundred, lattice, streetSection } from '../src/city/figures.ts';
import { homesAdded, streetLoads } from '../src/city/flow.ts';
import { around, decode, keyOf, toLngLat, toMetres } from '../src/city/grid.ts';
import { cellAt, raster, shadowTop, sunDir, type Vec } from '../src/city/light.ts';
import { familyOf } from '../src/city/looks.ts';
import { buildingArrays } from '../src/city/scene/mesh.ts';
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
    let n = 0; const s = new StaticCity('x', 10, (async () => (n++ ? { ok: true, json: async () => ix } : { ok: false, status: 500 })) as any);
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
    const near = [block(-24, 34, 12, 10, 6), block(0, 30, 20, 20, 6)], e = effectOf({ x: 10, y: 40, floors: 20, w: 20, d: 20, rot: 0 }, near);
    expect([...e.replaced]).toEqual([1]); expect(e.lost.get(0)).toBeGreaterThanOrEqual(1);
    expect(footprint({ x: 0, y: 0, floors: 1, w: 4, d: 2, rot: 90 }).map(Math.round)).toEqual([1, -2, 1, 2, -1, 2, -1, -2]);
  });
});

describe('streets', () => {
  it('sends added homes to the avenue, summing on the way, across a tile edge', () => {
    const home = (x: number, y: number) => block(x, y, 10, 10, 6, { allowed: 36, zone: 'RDM' }), one = homesAdded(home(0, 0));
    const T = (x: number, buildings: Building[], streets: Tile['streets']): Tile => ({ x, y: 0, buildings, streets, greens: [], zones: [], trees: [], facts: null });
    const L = streetLoads([T(0, [home(100, 2), home(0, 2)], [{ c: 'residential', p: [0, 0, 100, 0, 200, 0] }]), T(1, [], [{ c: 'residential', p: [200, 0, 300, 0] }, { c: 'primary', p: [300, -50, 300, 0, 300, 50] }])]);
    expect(L[0][0]).toEqual([Math.round(one), Math.round(2 * one)]); expect(L[1][0]).toEqual([Math.round(2 * one)]); expect(L[1][1]).toEqual([0, 0]);
  });
  it('adds no homes where nobody may live', () => { expect(homesAdded(block(0, 0, 20, 20, 6, { allowed: 30, zone: 'E1' }))).toBe(0); expect(familyOf('ZRP')).toBe('open'); });
});

describe('drawing', () => {
  it('unrolls a street with each building on one side only', () => {
    const t = (b: Building): Tile[] => [{ x: 0, y: 0, buildings: [b], streets: [], greens: [], zones: [], trees: [], facts: null }];
    const over = t(block(20, -3, 20, 20, 30));   // its corner crosses the axis, its middle is on the left
    expect(streetSection(over, [0, 0, 100, 0], 1, 100, 200).max).toBe(30); expect(streetSection(over, [0, 0, 100, 0], -1, 100, 200).max).toBe(12);
  });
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
