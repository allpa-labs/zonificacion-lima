// The streets of the main map, with the homes that leave and come home through each. scripts/build_roads.py writes the
// streets, scripts/city-facts.ts the homes. The 3D view reads the same counts from its tiles.
import { rough, TRIPS } from './flow.ts';

export interface Road { c: string; n?: string; o?: 1; /** whole decimetres on the city grid */ p: number[]; /** homes per leg, see `pack` */ h?: number[] }
export interface RoadFile { origin: [number, number]; scale: [number, number]; /** homes in use for each one that the floor area could hold, from the census */ one: number; /** homes today and homes that would fit, in all */ homes: [number, number]; roads: Road[] }
export const metresOf = (r: Pick<Road, 'p'>) => r.p.map((v) => v / 10);

/** Four numbers per leg (today leaving, today coming home, added leaving, added coming home), written only where one changes: leg, a, b, c, d, leg, … */
export function pack(rows: number[][]): number[] {
  const o: number[] = []; let last = '0,0,0,0';
  rows[0].forEach((_, i) => { const v = rows.map((r) => r[i]), k = String(v); if (k !== last) { o.push(i, ...v); last = k; } });
  return o;
}
export interface Homes { today: [out: number, home: number]; added: [out: number, home: number] }
/** The stretches of a road that carry the same homes: corners from `a` to `b`. */
export function stretches(r: Road): (Homes & { a: number; b: number })[] {
  const h = r.h ?? [], end = r.p.length / 2 - 1, o: (Homes & { a: number; b: number })[] = [];
  if (h[0] !== 0) o.push({ a: 0, b: h[0] ?? end, today: [0, 0], added: [0, 0] });
  for (let i = 0; i < h.length; i += 5) o.push({ a: h[i], b: h[i + 5] ?? end, today: [h[i + 1], h[i + 2]], added: [h[i + 3], h[i + 4]] });
  return o;
}
/** Streets that carry people who neither live nor stop there. What passes through them is not ours to count. */
export const THROUGH = new Set(['motorway', 'trunk', 'primary', 'secondary']);
/** Rush-hour cars of the homes on a street. With homes to be added, the low end fills them as today's are filled, and the high end fills them all. */
export const carRange = (today: number, added = 0, one = 1): [number, number] => [rough((today + added * one) * TRIPS[0]), rough((today + added) * TRIPS[1])];
/** Middle of the range of rush-hour cars, for a width or a colour. Never written as a number. */
export const middle = (homes: number) => (homes * (TRIPS[0] + TRIPS[1])) / 2;

/** What has been published about the speed of an avenue, in km/h: average over the day by direction, and the slowest ten minutes. */
export interface Speed { mean: [number, number]; worst: number }
const AAP: [RegExp, Speed][] = [
  [/Javier Prado Oeste/, { mean: [17, 18], worst: 7 }],
  [/Javier Prado/, { mean: [25, 30], worst: 7 }],
  [/La Marina/, { mean: [21, 23], worst: 11 }],
];
/** Asociación Automotriz del Perú, traffic report for Lima, first half of the year, from Google's traffic data. */
export const speedOf = (name?: string): Speed | null => (name ? AAP.find(([re]) => re.test(name))?.[1] ?? null : null);
