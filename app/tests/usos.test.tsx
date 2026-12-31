import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { changesOf, feedOf } from '../scripts/cambios.ts';
import { lookAround } from '../src/city/around.ts';
import { blockAt, buildingsOn, ruleOf } from '../src/city/block.ts';
import { CountedCity, Counts } from '../src/city/counts.ts';
import { effectOf, groupOf, rectangle, ruleOn, shadesOn, volumes } from '../src/city/facts.ts';
import { decode, grownTo, toMetres } from '../src/city/grid.ts';
import { LOOKS } from '../src/city/looks.ts';
import { darkToday, versus } from '../src/city/rule.ts';
import type { CitySource } from '../src/city/source.ts';
import { How, type Building, type CityIndex, type RawTile, type Tile, type Zone } from '../src/city/types.ts';
import { Changes } from '../src/preview/cambios.tsx';
import { changeName, type Change } from '../src/preview/changes.ts';
import { isScene, read, write, type Scenario } from '../src/preview/link.ts';
import { summaryOf, type Shown } from '../src/preview/summary.ts';
import { altoURL } from '../src/ui/links.ts';

const at = (p: string) => new URL(p, import.meta.url), json = (p: string) => JSON.parse(readFileSync(at(p), 'utf8'));
const block = (x: number, y: number, w: number, d: number, h: number, more: Partial<Building> = {}): Building => ({ r: [x, y, x + w, y, x + w, y + d, x, y + d], how: 0, h, allowed: h, area: w * d, zone: 'RDM', ...more });
const tile = (x: number, y: number, buildings: Building[], zones: Zone[] = []): Tile => ({ x, y, buildings, streets: [], greens: [], zones, trees: [], facts: null });

describe('a link', () => {
  const full: Scenario = { view: { at: [-77.0527, -12.0885], distance: 1500, tilt: 50, turn: -30 }, name: 'Jr. Huiracocha, 2', lens: 'sun', grown: 0.4, hour: 9.5, look: 'luna', plan: true, drawn: { floors: 12, at: [-77.05, -12.09], ring: [100, 0, 100, 150, 0, 150] } };
  it('says the same scene after a round trip', () => {
    expect(read(write(full))).toEqual(full);
    const rule: Scenario = { rule: { floors: 9, blocks: [[-77.05, -12.09], [-77.051, -12.091]] } }, change: Scenario = { change: '2670-san-isidro', example: true }, place: Scenario = { place: [-77.05, -12.09], floors: 10 };
    for (const s of [rule, change, place]) { expect(read(write(s))).toEqual(s); expect(isScene(s)).toBe(true); }
    expect(isScene(read('n=Lince'))).toBe(false);
  });
  it('ignores what it cannot read and keeps the rest', () => {
    expect(read('v=1,2&p=abc&f=9&e=5;x;1,1&r=0;-77,-12&cambio=<b>&capa=nada&g=900&h=&estilo=x&n=Hola')).toEqual({ name: 'Hola' });
    expect(read('p=2.35,48.85&f=9')).toEqual({});   // another city
    expect(read('p=-77.05,-12.09&f=99')).toEqual({ place: [-77.05, -12.09], floors: 30, clipped: true });
    expect(read('r=8;-77.05,-12.09;nada').rule).toEqual({ floors: 8, blocks: [[-77.05, -12.09]] });
    expect(read('v=-77.05,-12.09,1,200,5').view).toMatchObject({ distance: 900, tilt: 74 });
  });
  it('from the main map opens the same place', () => {
    expect(read(altoURL([-77.05, -12.09], { name: 'Av. Brasil & Cía', grown: true }).split('?')[1])).toEqual({ place: [-77.05, -12.09], grown: 1, name: 'Av. Brasil & Cía' });
    expect(read(altoURL([-77.05, -12.09], { floors: 10 }).split('?')[1])).toEqual({ place: [-77.05, -12.09], floors: 10 });
  });
});

describe('growth', () => {
  it('is whole floors: an estimate just under the rule is already at it', () => { expect([grownTo(8.8, 3), grownTo(9.4, 3), grownTo(6, 3), grownTo(30, 3)]).toEqual([8.8, 9.4, 9, 30]); });
});

describe('a block', () => {
  const zone = (r: number[], more: Partial<Zone> = {}): Zone => ({ r, z: 'RDM', d: 'San Isidro', tb: 5, ...more }) as Zone;
  const west = zone([150, 50, 200, 50, 200, 100, 150, 100]), east = zone([200, 50, 240, 50, 240, 100, 200, 100]), other = zone([200, 120, 240, 120, 240, 160, 200, 160]), taller = zone([200, 50, 240, 50, 240, 100, 200, 100], { tb: 8 });
  const inWest = block(160, 60, 20, 20, 6, { allowed: 15, floorsAllowed: 5 }), inEast = block(210, 60, 20, 20, 6, { allowed: 15, floorsAllowed: 5 }), away = block(210, 130, 20, 20, 6);
  const tiles = [tile(0, 0, [inWest], [west]), tile(1, 0, [inEast, away], [east, other])];
  it('is put back together across a tile cut, without its look-alikes', () => {
    const b = blockAt(tiles, 200, 170, 70); expect(b).toHaveLength(2); expect(b).not.toContain(other);
    expect(buildingsOn(tiles, b)).toEqual([inWest, inEast]); expect(blockAt(tiles, 200, 10, 10)).toEqual([]);
    expect(blockAt([tile(0, 0, [], [west]), tile(1, 0, [], [taller])], 200, 170, 70)).toEqual([west]);
  });
  it('takes the rule that covers most ground', () => { expect(ruleOf([inWest, inEast, block(0, 0, 90, 90, 6, { floorsAllowed: 9 })])).toBe(9); expect(ruleOf([away])).toBeNull(); });
  it('under a new rule grows, but nobody comes down and sheds stay', () => {
    const p = ruleOn([inWest, block(0, 0, 20, 20, 60), block(30, 0, 5, 5, 3)], 8); expect(volumes(p).map((v) => v.h)).toEqual([24, 60, 3]);
  });
  it('compares today with the new rule on the same measure', () => {
    const south = block(160, 20, 20, 12, 6), near = [inWest, inEast, south], p = ruleOn([inWest, inEast], 12), v = versus(p, effectOf(p, near), darkToday(p, near));
    expect(v.today.floors).toBe(5); expect(v.changed.floors).toBe(12); expect(v.changed.homes).toBeGreaterThan(v.today.homes); expect(v.changed.dark).toBeGreaterThanOrEqual(v.today.dark);
    const same = ruleOn([inWest, inEast], 5), w = versus(same, effectOf(same, near), darkToday(same, near)); expect(w.changed).toEqual(w.today);
  });
  it('and several towers stand as several, not as the box around them', () => {
    const g = groupOf([{ r: rectangle(0, 0, 20, 20) }, { r: rectangle(80, 0, 20, 20) }], 18); expect(volumes(g)).toHaveLength(2); expect(volumes(g)[0].h).toBe(54); expect(g.x).toBeCloseTo(40);
    const between = block(35, -5, 10, 10, 6); expect(effectOf(g, [between]).replaced.size).toBe(0);
  });
});

describe('what may grow next door', () => {
  // the sun of the equinox goes round by the north here
  const mine = block(0, 0, 20, 20, 9), north = block(0, 30, 20, 20, 6, { allowed: 45 }), south = block(0, -40, 20, 20, 6, { allowed: 45 }), done = block(30, 0, 20, 20, 30);
  it('names the neighbour that takes the most sun, with the ground between them', () => {
    const s = shadesOn(mine, [mine, north, south, done]); expect(s[0].b).toBe(north); expect(s[0].metres).toBeCloseTo(10); expect(s[0].angle).toBeCloseTo(Math.PI / 2); expect(s.map((k) => k.b)).not.toContain(done); expect(s.map((k) => k.b)).not.toContain(mine);
  });
  it('is empty when nobody around may grow', () => { expect(shadesOn(mine, [mine, done])).toEqual([]); });
});

describe('counted floors', () => {
  const memory = (v: Record<string, string> = {}) => ({ getItem: (k: string) => v[k] ?? null, setItem: (k: string, s: string) => { v[k] = s; } });
  it('stay in the browser and are laid over the city once', async () => {
    const store = memory(), first = new Counts(store); expect(first.keep(7, 10)).toBe(true);
    const b = block(0, 0, 20, 20, 6, { osm: 7, how: How.estimated, floorsAllowed: 5, allowed: 15, first: true }), t = tile(0, 0, [b, block(50, 0, 20, 20, 6)]);
    const city = new CountedCity({ tile: async () => t } as unknown as CitySource, new Counts(store), 40), got = (await city.tile('0_0'))!;
    expect(got.buildings[0]).toMatchObject({ h: 30, allowed: 30, how: How.counted, mine: true, first: false }); expect(got.buildings[1].h).toBe(6);
  });
  it('survive a browser that keeps nothing, or keeps nonsense', () => {
    const shut = new Counts({ getItem: () => { throw new Error('no'); }, setItem: () => { throw new Error('no'); } }); expect(shut.keep(1, 4)).toBe(false); expect(shut.size).toBe(1);
    expect(new Counts(memory({ 'alto.conteos': '{"1":4,"2":-3,"3":"x","4":900}' })).size).toBe(1); expect(new Counts(memory({ 'alto.conteos': 'nada' })).size).toBe(0); expect(new Counts(null).size).toBe(0);
  });
});

describe('published tiles', () => {
  it('name every estimate and never one above its counted neighbour data', () => {
    const ix: CityIndex = json('../public/data/city/index.json'); let counted = 0, estimated = 0, unknown = 0, linked = 0;
    for (const [x, y] of ix.tiles) for (const b of decode(x, y, ix.size, json(`../public/data/city/t/${x}_${y}.json`) as RawTile, null).buildings) { if (b.how === How.counted) counted++; else if (b.how === How.estimated) estimated++; else unknown++; if (b.osm) linked++; expect(b.h).toBeGreaterThan(0); if (b.first) expect(b.how).not.toBe(How.counted); }
    expect(estimated / (counted + estimated + unknown)).toBeGreaterThan(0.9); expect(unknown).toBeLessThan(800); expect(linked).toBeGreaterThan(8000);
  });
});

describe('zoning changes', () => {
  const list: Change[] = json('../public/data/cambios.json'), notes = json('../../data/cambios_notas.json'), names = json('../public/data/rules.json').zone_names;
  it('the published list and feed are the ones this data gives', () => {
    const near = new Map(list.map((c) => [c.id, c.near])), again = changesOf(json('../public/data/data.json'), notes, list, '2099-01-01').map((c) => ({ ...c, ...(near.get(c.id) ? { near: near.get(c.id) } : {}) }));
    expect(again).toEqual(list); expect(readFileSync(at('../public/data/cambios.xml'), 'utf8')).toBe(feedOf(list, names));
  });
  it('has one entry per change, and a link that opens it', () => { expect(new Set(list.map((c) => c.id)).size).toBe(list.length); for (const c of list) { expect(read(`cambio=${c.id}`).change).toBe(c.id); expect(c.rings.length).toBeGreaterThan(0); expect(changeName(c)).not.toMatch(/undefined|null/); } });
  it('puts the example towers inside the blocks that changed', () => {
    const ix: CityIndex = json('../public/data/city/index.json');
    for (const c of list) for (const [lng, lat] of c.note?.ejemplo?.torres ?? []) { const [x, y] = toMetres(ix, lng, lat), box = c.rings.flat().map((p) => toMetres(ix, p[0], p[1])); expect(x).toBeGreaterThan(Math.min(...box.map((p) => p[0]))); expect(x).toBeLessThan(Math.max(...box.map((p) => p[0]))); expect(y).toBeGreaterThan(Math.min(...box.map((p) => p[1]))); expect(y).toBeLessThan(Math.max(...box.map((p) => p[1]))); }
  });
  it('never judges a project, and says what it could not read', () => {
    const said = JSON.stringify(notes); expect(said).not.toMatch(/ilegal|infring|irregular|corrup/i); for (const n of Object.values(notes) as any[]) if (n.ejemplo) { expect(n.falta).toBeTruthy(); expect(n.ejemplo.nota).toBeTruthy(); }
  });
  it('makes a page that lists them all', () => { vi.stubGlobal('location', new URL('http://x/cambios.html#%')); const html = renderToStaticMarkup(<Changes list={list} />); for (const c of list) expect(html).toContain(`cambio=${c.id}`); vi.unstubAllGlobals(); });
  it('escapes what goes into the feed', () => { expect(feedOf([{ ...list[0], near: 'A & <B>', note: undefined, from: undefined, to: undefined, what: 'X' }], names)).toContain('A &amp; &lt;B&gt;'); });
});

describe('the one-page sheet', () => {
  const b = block(0, 0, 20, 20, 6, { allowed: 24, floorsAllowed: 8, how: How.estimated, sun: { now: 5, then: 3, lost: 2 } }), t = tile(0, 0, [b]), shown: Shown = { place: 'Calle Uno', around: lookAround([t], 0, 0), allowed: false, grown: 0, rule: { z: 'RDM', d: 'San Isidro', tb: 8 }, spot: null, shades: null, p: null, effect: null, beside: null, versus: null, blocks: 0, change: null, look: LOOKS[0] };
  const say = (o: Partial<Shown>) => JSON.stringify(summaryOf({ ...shown, ...o }));
  it('speaks of today in the present', () => { for (const o of [{}, { spot: { b } }]) expect(say(o)).not.toMatch(/[a-z](ría|rían)\b|creciera|nuevas/i); expect(say({ allowed: true })).toContain('cabrían'); });
  it('names estimates and never invents a value', () => { expect(say({ spot: { b } })).toContain('estimados por satélite'); for (const o of [{}, { spot: { b } }, { allowed: true, around: null }, { around: null }]) expect(say(o)).not.toMatch(/NaN|undefined|Infinity/); });
  it('compares two rules', () => { const p = ruleOn([b], 12), e = effectOf(p, [b]), s = summaryOf({ ...shown, p, effect: e, versus: versus(p, e, darkToday(p, [b])), blocks: 1 }); expect(s.about).toContain('de 8 a 12 pisos'); expect(s.compare!.rows[0]).toEqual(['Pisos permitidos', '8', '12']); expect(s.notes.join(' ')).toContain('no una propuesta oficial'); });
});
