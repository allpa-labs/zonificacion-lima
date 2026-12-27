// How well a new building sits among what is already there: five readings from 0 to 100, each with a plain meaning.
// They are not added up. A building is as good a neighbour as its weakest reading.
import { footprintArea, type Beside, type Effect, type Proposal } from './facts.ts';
import { homesIn, TRIPS } from './flow.ts';

export type Reading = 'neighbours' | 'open' | 'traffic' | 'rule' | 'height';
/** Added rush-hour car trips at which traffic guidelines commonly ask for a study of their own. */
export const STUDY = 100;
/** From these scores up a building fits well, or only partly. Our own marks, shown to the reader. */
export const FITS = 80, PARTLY = 50;
export interface Health { /** 0 to 100; null where the city has no data for it */ scores: Record<Reading, number | null>; weakest: Reading | null; level: 'fits' | 'partly' | 'heavy' | null }

export function healthOf(p: Proposal, effect: Effect, beside: Beside, rule: { z: string; tb?: number } | null): Health {
  const share = (v: number) => Math.round(100 * Math.max(0, Math.min(1, v))), homes = homesIn(footprintArea(p), p.floors, rule?.z);
  const scores: Health['scores'] = {
    neighbours: effect.kept === null ? null : share(effect.kept),                       // neighbours within 100 m that keep their sun
    open: effect.open === null ? null : share(effect.open),                             // sun left on streets and open ground within 100 m
    traffic: homes > 0 ? share(1 - (homes * TRIPS[1]) / STUDY) : null,                  // distance to the point where a study is due
    rule: rule?.tb ? share(rule.tb / p.floors) : null,                                  // floors the zone allows for each one drawn
    height: beside.n ? share(beside.floors / p.floors) : null,                          // floors the neighbours have for each one drawn
  };
  let weakest: Reading | null = null;
  for (const k of Object.keys(scores) as Reading[]) if (scores[k] !== null && (weakest === null || scores[k]! < scores[weakest]!)) weakest = k;
  const low = weakest && scores[weakest]!;
  return { scores, weakest, level: low === null ? null : low >= FITS ? 'fits' : low >= PARTLY ? 'partly' : 'heavy' };
}
