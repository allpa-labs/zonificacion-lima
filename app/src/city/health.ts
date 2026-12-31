// How well a new building sits among what is already there: five readings from 0 to 100, each with a plain meaning.
// They are not added up. A building is as good a neighbour as its weakest reading.
import { footprintArea, type Beside, type Effect, type Proposal } from './facts.ts';
import { homesIn, TRIPS } from './flow.ts';

export type Reading = 'neighbours' | 'open' | 'traffic' | 'rule' | 'height';
/** Added rush-hour car trips below which United States guidance (ITE, New York State) expects no significant change. We know of no figure for Lima. */
export const TRIPS_MAX = 100;
/** From these scores up a building fits well, or only partly. Our own marks, shown to the reader. */
export const FITS = 80, PARTLY = 50;
export interface Health { /** homes that would fit, and the car trips they could add at rush hour, at most */ homes: number; trips: number; /** 0 to 100; null where the city has no data for it */ scores: Record<Reading, number | null>; weakest: Reading | null; /** the weakest besides the rule */ heaviest: Reading | null; level: 'fits' | 'partly' | 'heavy' | null }

export function healthOf(p: Proposal, effect: Effect, beside: Beside, rule: { z: string; tb?: number } | null, /** what the ordinances say of it, null where they give no number */ fit: 'fits' | 'guess' | 'depends' | 'over' | null): Health {
  const share = (v: number) => Math.round(100 * Math.max(0, Math.min(1, v))), homes = homesIn(footprintArea(p), p.floors, rule?.z), trips = homes * TRIPS[1];
  const scores: Health['scores'] = {
    neighbours: effect.next.n ? share(1 - effect.next.lost / effect.next.n) : null,                       // neighbours within 100 m that keep their sun
    open: effect.open === null ? null : share(effect.open),                             // sun left on streets and open ground within 100 m
    traffic: homes > 0 ? share(1 - trips / TRIPS_MAX) : null,                  // how far it stays from TRIPS_MAX
    // breaking the limit by one floor is breaking it: no share of a hundred
    rule: fit === null ? null : fit === 'fits' ? 100 : fit === 'depends' || fit === 'guess' ? 60 : Math.min(30, rule?.tb ? share(rule.tb / p.floors) : 30),
    height: beside.n ? share(beside.floors / p.floors) : null,                          // floors the neighbours have for each one drawn
  };
  const least = (of: Reading[]) => of.reduce<Reading | null>((w, k) => (scores[k] !== null && (w === null || scores[k]! < scores[w]!) ? k : w), null), all = Object.keys(scores) as Reading[];
  const weakest = least(all), heaviest = least(all.filter((k) => k !== 'rule'));
  const low = weakest && scores[weakest]!;
  return { homes: Math.round(homes), trips: Math.round(trips), scores, weakest, heaviest, level: low === null ? null : low >= FITS ? 'fits' : low >= PARTLY ? 'partly' : 'heavy' };
}
