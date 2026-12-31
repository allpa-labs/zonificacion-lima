// What a building adds to the block: apartments, residents, cars and water (old impactHTML numbers).
import { homeShare, openShare } from '../city/lot.ts';
import { at } from './dataset';
import type { Assessment, Ctx, Outcome } from './engine';
import type { Dataset, Inputs, Rules } from './types';

export interface ImpactRow { x: number; p: number; car: number; w: number }
export interface Impact { base: number; lot: number; a: ImpactRow; b: ImpactRow | null; soil: { sz: string; t: string; risk: number } | null }

export function impact(D: Dataset, R: Rules, c: Ctx, o: Outcome, F: number | null, inp: Partial<Inputs>, as: Assessment): Impact | null {
  const I = R.impact;
  if (!I || o.lo == null) return null;
  const base = as && as.ref && as.ref.hi != null ? as.ref.hi : o.hi!, L = inp.lot || 300;
  const open = openShare(R, c, L) / 100, homes = homeShare(c.z);   // the same lot and the same homes as in the 3D model
  const u = (n: number) => Math.floor((n * L * (1 - open) * homes * I.saleable) / I.flat_m2);
  const row = (n: number): ImpactRow => { const x = u(n), p = x * I.people_per_flat; return { x, p, car: x * I.cars_per_flat, w: (p * I.water_lppd) / 1000 }; };
  const sf = at(D.soil, c.p), sz = sf && sf.properties.sz, SD = sz && R.soil[sz];
  return { base, lot: L, a: row(base), b: F && F > base ? row(F) : null, soil: SD ? { sz: sz!, t: SD.t, risk: SD.risk } : null };
}
