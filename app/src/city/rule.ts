// A new rule for a block against the rule of today. Pure: the panel and the printed sheet read the same numbers.
import { ruleOf } from './block.ts';
import { effectOf, volumes, type Effect, type Proposal } from './facts.ts';
import { homesAdded, TRIPS } from './flow.ts';
import type { Vec } from './light.ts';
import type { Building } from './types.ts';

export interface Side { /** floors on an ordinary lot; null where the zone fixes none */ floors: number | null; /** homes that would fit on top of today's */ homes: number; /** neighbours that would lose an hour of sun or more */ dark: number; /** car trips they could add at rush hour, at most */ trips: number; /** buildings that may grow */ grow: number }
export interface Versus { today: Side; changed: Side }
const side = (floors: number | null, list: Building[], tops: number[], dark: number): Side => {
  const homes = Math.round(list.reduce((a, b, k) => a + homesAdded({ ...b, allowed: tops[k] }), 0));
  return { floors, homes, dark, trips: Math.round(homes * TRIPS[1]), grow: list.filter((b, k) => tops[k] > b.h + 1).length };
};
/** What today's rule already does to the neighbours. It does not depend on the floors being tried. */
export const darkToday = (p: Proposal, near: Building[], day?: Vec[]) => effectOf(p, near, p.block!.map((b) => ({ r: b.r, i: b.i, h: b.allowed })), day).lost.size;
export function versus(p: Proposal, effect: Effect, /** from `darkToday` */ dark: number): Versus {
  const list = p.block!;
  return { today: side(ruleOf(list), list, list.map((b) => b.allowed), dark), changed: side(p.floors, list, volumes(p).map((v) => v.h), effect.lost.size) };
}
