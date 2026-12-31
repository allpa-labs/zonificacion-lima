// What surrounds a point: the numbers behind the panel, today and with everything zoning allows. Pure.
import { hundred, measured, type Mix } from './figures.ts';
import { homesAdded } from './flow.ts';
import { FAMILIES, familyOf, type Family } from './looks.ts';
import { FLOOR, How, type Building, type Tile } from './types.ts';

/** Metres around the point in view that the panel talks about. */
export const AROUND = 400;
/** A street and its busiest leg: how many homes leave through it, and where. */
export interface Busy { n: string; v: number; x: number; y: number }
export interface Around {
  list: Building[]; n: number;
  /** buildings of known height, their average floors today and at the zoning height, and a hundred points that stand for them */
  known: number; floorsNow: number; floorsThen: number; mix: Mix[];
  /** buildings that may grow, and the homes that would fit */
  grow: number; homes: number;
  /** buildings with a limit, those whose limit is our estimate, those whose height was counted, and those whose rules are not written down */
  limited: number; guessed: number; counted: number; uncoded: number;
  /** average hours of sun on the walls today, and buildings that would lose an hour; null where the sun is not measured */
  hours: number | null; dark: number | null;
  families: [Family, number][];
  /** the five side streets that most homes leave through */
  streets: { today: Busy[]; added: Busy[] };
}
const mean = (list: Building[], of: (b: Building) => number) => (list.length ? list.reduce((a, b) => a + of(b), 0) / list.length : 0);

export function lookAround(tiles: Tile[], x: number, y: number): Around {
  const list = tiles.flatMap((t) => t.buildings).filter((b) => b.zone && Math.hypot(b.r[0] - x, b.r[1] - y) < AROUND), known = list.filter(measured), sunny = list.filter((b) => b.sun);
  const count = new Map<Family, number>(); for (const b of list) { const f = familyOf(b.zone); count.set(f, (count.get(f) ?? 0) + 1); }
  const busiest = (of: 'today' | 'added'): Busy[] => {
    const best = new Map<string, Busy>();
    for (const t of tiles) for (const { n, p, [of]: load } of t.streets) if (n) load?.forEach((v, i) => {
      const u = (p[i * 2] + p[i * 2 + 2]) / 2, w = (p[i * 2 + 1] + p[i * 2 + 3]) / 2;
      if (v > (best.get(n)?.v ?? 9) && Math.hypot(u - x, w - y) < AROUND) best.set(n, { n, v, x: u, y: w });
    });
    return [...best.values()].sort((a, b) => b.v - a.v).slice(0, 5);
  };
  return {
    list, n: list.length, known: known.length, floorsNow: mean(known, (b) => b.h / FLOOR), floorsThen: mean(known, (b) => b.allowed / FLOOR), mix: hundred(known),
    grow: list.filter((b) => b.allowed > b.h + 1).length, homes: list.reduce((a, b) => a + homesAdded(b), 0),
    limited: list.filter((b) => b.floorsAllowed).length, guessed: list.filter((b) => b.floorsAllowed && b.guessed).length, counted: list.filter((b) => b.how === How.counted).length, uncoded: list.filter((b) => b.uncoded).length,
    hours: sunny.length ? mean(sunny, (b) => b.sun!.now) : null, dark: sunny.length ? sunny.filter((b) => b.sun!.lost >= 1).length : null,
    families: FAMILIES.filter((f) => count.has(f)).map((f) => [f, count.get(f)!]), streets: { today: busiest('today'), added: busiest('added') },
  };
}
