// The lot under a building. Lima publishes no lots for these districts, so it is read back from the outline: what the rules
// leave open is added to what is built. Pure, shared by scripts/city-law.ts and the page.
import { evaluateBase, RES, type Ctx } from '../domain/engine.ts';
import type { Rules } from '../domain/types.ts';
import { familyOf } from './looks.ts';
import { FLOOR, type Shape } from './types.ts';

/** Percent of the lot the rules leave without a building, for a home on a lot of this size. */
export function openShare(R: Rules, c: Pick<Ctx, 'rb' | 'z'>, lot: number): number {
  const Z = R.rulebooks[c.rb!]?.zones?.[c.z!]; if (Z?.com) return 0;
  const rows: { lot: number; open?: number; use: string }[] = (Z?.rows ?? []).filter((r: any) => r.open);
  return ([...rows].reverse().find((r) => lot >= r.lot) ?? rows[0])?.open ?? 100 * R.impact.open_default;
}
/** The part of a building that is homes: in a zone for shops and homes we count half. */
export const homeShare = (z: string | null | undefined) => (familyOf(z ?? '') === 'shops' ? 0.5 : 1);
/** m² of lot that a footprint of so many m² would need. */
export function lotUnder(R: Rules, c: Pick<Ctx, 'rb' | 'z'>, footprint: number): number {
  let lot = footprint / 0.7; for (let i = 0; i < 4; i++) lot = footprint / (1 - openShare(R, c, lot) / 100);
  return Math.round(lot);
}
/** The smallest lot of a zone in Magdalena whose table names one. The heights plan gives the floors there, but not on any lot; a tenth less is still let through. */
export function smallest(R: Rules, c: Pick<Ctx, 'rb' | 'z'>, lot: number): number | null { const min: number | undefined = c.rb === 'MAG3' ? R.rulebooks.MAG3.zones?.[c.z!]?.rows?.[0]?.lot : undefined; return min && lot < 0.9 * min ? min : null; }
/** Metres across the narrow way. */
export function width(s: Shape, area: number): number {
  let best = Infinity; const r = s.r, n = r.length;
  for (let i = 0; i < n; i += 2) {
    const dx = r[(i + 2) % n] - r[i], dy = r[(i + 3) % n] - r[i + 1], l = Math.hypot(dx, dy); if (l < 1) continue;
    let a = Infinity, b = -Infinity; for (let j = 0; j < n; j += 2) { const v = (-(r[j] - r[i]) * dy + (r[j + 1] - r[i + 1]) * dx) / l; a = Math.min(a, v); b = Math.max(b, v); }
    best = Math.min(best, b - a);
  }
  return Number.isFinite(best) ? best : Math.sqrt(area);
}
/** Our own limit: nobody raises a building more than six times as tall as it is wide on a lot of its own. */
export const SLENDER = 6;
/** Floors a building could reach on the lot it seems to have, without joining it to the next one. Null where the rules give no number. */
export function fits(R: Rules, c: Ctx, s: Shape, area: number, /** the zone's figure for an ordinary lot */ usual: number): number | null {
  if (!RES.includes(c.z!) || !R.rulebooks[c.rb!]) return null;
  const lot = lotUnder(R, c, area), o = evaluateBase(R, c, { lot }); if (o.lo == null && o.why !== 'minlot') return null;
  // under the smallest lot of the table nothing new fits; where the street is in doubt, the lower of two figures
  const by = o.lo == null || smallest(R, c, lot) ? 0 : o.flag === 'formula' ? Math.min(o.lo, usual) : o.lo;
  return Math.min(by, Math.max(1, Math.floor((SLENDER * width(s, area)) / FLOOR)));
}
