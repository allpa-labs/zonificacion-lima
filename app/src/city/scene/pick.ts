// What a ray from the eye hits: a building, or the ground. Pure, so a test can check the quick way against the slow one.
import { inShape } from '../light.ts';
import type { Building } from '../types.ts';

export interface V3 { x: number; y: number; z: number }
export interface Hit { x: number; y: number; building: Building | null }
/** No roof is taller than this; the walk starts here and goes down in steps. */
const TOP = 120, STEP = 0.75;
/** A building is only tested where its first corner is this close, on both axes, to the point on the ray. */
const BOX = 150;
/** So a building whose first corner is farther than this from the ray's path over the ground can never be the answer. */
const REACH = BOX * Math.SQRT2 + 0.01;

/** Walk down the ray from the tallest possible roof to the ground; the first building whose roof is above the step and
 *  whose outline holds it is the answer. `g` is how far the model has grown, 0 today, 1 at its zoning height. */
export function walk(o: V3, d: V3, g: number, list: readonly Building[]): Hit | null {
  if (d.z >= 0) return null;
  for (let z = TOP; z > 0; z -= STEP) { const t = (z - o.z) / d.z, x = o.x + d.x * t, y = o.y + d.y * t; for (const b of list) if (b.h + (b.allowed - b.h) * g >= z && Math.abs(b.r[0] - x) < BOX && Math.abs(b.r[1] - y) < BOX && inShape(b, x, y)) return { x, y, building: b }; }
  const t = -o.z / d.z; return { x: o.x + d.x * t, y: o.y + d.y * t, building: null };
}

/** The buildings `walk` could return, in the same order: those whose first corner lies within REACH of the ray's path
 *  over the ground between TOP and the ground. `walk` on these gives the same answer as on all of them, about 30 times sooner. */
export function along(o: V3, d: V3, list: readonly Building[]): Building[] {
  if (d.z >= 0) return [];
  const t0 = (TOP - o.z) / d.z, t1 = -o.z / d.z, ax = o.x + d.x * t0, ay = o.y + d.y * t0, ux = d.x * (t1 - t0), uy = d.y * (t1 - t0), uu = ux * ux + uy * uy || 1, R = REACH * REACH;
  const out: Building[] = [];
  for (const b of list) {
    const px = b.r[0] - ax, py = b.r[1] - ay, k = Math.max(0, Math.min(1, (px * ux + py * uy) / uu)), qx = px - ux * k, qy = py - uy * k;
    if (qx * qx + qy * qy <= R) out.push(b);
  }
  return out;
}

/** The quick pick: the same answer as `walk` over every building. */
export const pickAlong = (o: V3, d: V3, g: number, list: readonly Building[]) => walk(o, d, g, along(o, d, list));
