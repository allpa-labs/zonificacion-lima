// Tiles on the metre grid: keys, decoding, and what to load around a point. No network and no rendering.
import { FLOOR, type Building, type CityIndex, type RawFacts, type RawTile, type Shape, type Tile } from './types.ts';

export type Key = `${number}_${number}`;
export const keyOf = (x: number, y: number): Key => `${x}_${y}`;
/** Sheds and guard huts keep their height even where zoning allows more. */
export const SMALLEST_LOT = 40;

export function ringArea(r: number[]): number {
  let a = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1];
  return Math.abs(a) / 2;
}

/** The height a rule of so many floors leaves a building at. Nobody comes down, and an estimate a few decimetres under
 *  the rule is already at it: growth is whole floors. */
export const grownTo = (h: number, floors: number) => (Math.round(h / FLOOR) >= floors ? h : floors * FLOOR);
/** File units to metres on the city grid. */
export function decode(x: number, y: number, size: number, raw: RawTile, facts: RawFacts | null): Tile {
  const ox = x * size, oy = y * size;
  const flat = (r: number[]) => r.map((v, i) => v / 10 + (i % 2 ? oy : ox));
  const shape = <T extends Shape>(s: T): T => ({ ...s, r: flat(s.r), ...(s.i ? { i: s.i.map(flat) } : {}) });
  const known = facts?.b.length === raw.b.length ? facts : null;   // facts measured on another build are worse than none
  return {
    x, y, facts: known, trees: flat(raw.t),
    streets: raw.r.map((s, k) => ({ ...s, p: flat(s.p), ...(known?.r[k]?.length ? { added: known.r[k] } : {}), ...(known?.n?.[k]?.length ? { today: known.n[k] } : {}) })), greens: raw.g.map(shape), zones: raw.z.map(shape),
    buildings: raw.b.map((b, k): Building => {
      const { r, i } = shape(b), h = b.h / 10, f = known?.b[k];
      const area = ringArea(r) - (i ?? []).reduce((a, q) => a + ringArea(q), 0);
      return {
        r, i, h, area, how: b.s, ...(b.o ? { osm: b.o } : {}), ...(b.p ? { photo: b.p } : {}), ...(b.q ? { first: true } : {}), zone: b.z, floorsAllowed: b.tb, floorsMost: b.tm ?? b.tb,
        ...(b.tb ? { fits: b.g ?? b.tb } : {}), ...(b.e ? { guessed: true } : {}), ...(b.x ? { uncoded: true } : {}),
        allowed: b.tb && area > SMALLEST_LOT ? grownTo(h, b.g ?? b.tb) : h,
        sun: f && { now: f[0] / 10, then: f[1] / 10, lost: f[2] / 10 },
      };
    }),
  };
}

/** Tiles that a circle touches, nearest first, so the middle of the screen fills in first. */
export function around(ix: CityIndex, has: (k: Key) => boolean, x: number, y: number, radius: number): Key[] {
  const s = ix.size, out: [number, Key][] = [];
  for (let j = Math.floor((y - radius) / s); j <= Math.floor((y + radius) / s); j++)
    for (let i = Math.floor((x - radius) / s); i <= Math.floor((x + radius) / s); i++) {
      const dx = Math.max(i * s - x, 0, x - (i + 1) * s), dy = Math.max(j * s - y, 0, y - (j + 1) * s);
      if (dx * dx + dy * dy <= radius * radius && has(keyOf(i, j))) out.push([Math.hypot((i + 0.5) * s - x, (j + 0.5) * s - y), keyOf(i, j)]);
    }
  return out.sort((a, b) => a[0] - b[0]).map((o) => o[1]);
}

export const toMetres = (ix: CityIndex, lng: number, lat: number): [number, number] => [(lng - ix.origin[0]) * ix.scale[0], (lat - ix.origin[1]) * ix.scale[1]];
export const toLngLat = (ix: CityIndex, x: number, y: number): [number, number] => [x / ix.scale[0] + ix.origin[0], y / ix.scale[1] + ix.origin[1]];
