// What a neighbourhood shares: parks, schools and water, for the people who live there today and for those who would come
// if everything grew. Pure. The people are our estimate, scaled to the census of the three districts.
import { AROUND } from './around.ts';
import { homesAdded, homesToday } from './flow.ts';
import { inShape } from './light.ts';
import type { Building, Tile } from './types.ts';

/** scripts/fetch_services.py writes it: x, y and name of each school, and rings of sea, in metres on the city grid. */
export interface Services { schools: [x: number, y: number, name: string][]; sea: number[][] }
/** litres a person uses in a day: RNE IS.010, temperate climate, as in rules.json */
export const WATER = 155;
const PARK = new Set(['park', 'garden', 'plaza']);
/** Metres between the points that measure the parks. */
const STEP = 4;

export interface Shared { people: { now: number; then: number }; /** m² of park within AROUND */ park: number; /** null when the list did not arrive */ schools: { n: string; x: number; y: number; metres: number }[] | null; /** m³ a day that the new homes would ask for */ water: number }
export function sharedAround(tiles: Tile[], list: Building[], /** per home of our estimate */ people: number, s: Services | null, x: number, y: number): Shared {
  const greens = tiles.flatMap((t) => t.greens).filter((g) => PARK.has(g.k)).map((g) => { let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; for (let i = 0; i < g.r.length; i += 2) { a = Math.min(a, g.r[i]); b = Math.max(b, g.r[i]); c = Math.min(c, g.r[i + 1]); d = Math.max(d, g.r[i + 1]); } return { g, a, b, c, d }; }).filter((k) => k.b > x - AROUND && k.a < x + AROUND && k.d > y - AROUND && k.c < y + AROUND);
  let n = 0; for (let v = y - AROUND; v < y + AROUND; v += STEP) for (let u = x - AROUND; u < x + AROUND; u += STEP) if (Math.hypot(u - x, v - y) < AROUND && greens.some((k) => u >= k.a && u <= k.b && v >= k.c && v <= k.d && inShape(k.g, u, v))) n++;
  const now = list.reduce((a, b) => a + homesToday(b), 0) * people, more = list.reduce((a, b) => a + homesAdded(b), 0) * people;
  return { people: { now, then: now + more }, park: n * STEP * STEP, water: (more * WATER) / 1000,
    schools: s && s.schools.map(([u, v, name]) => ({ n: name, x: u, y: v, metres: Math.hypot(u - x, v - y) })).filter((k) => k.metres < 2 * AROUND).sort((p, q) => p.metres - q.metres) };
}
