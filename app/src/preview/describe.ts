// What the mouse is over in the model, in the words of the open layer.
import type { Busy } from '../city/around.ts';
import { classOf, floorsOf, measured } from '../city/figures.ts';
import { familyOf } from '../city/looks.ts';
import { shortName } from '../city/names.ts';
import type { Lens } from '../city/scene/scene.ts';
import type { Building } from '../city/types.ts';
import type { Under } from './usePointing.ts';
import { FAMILY_NAME, floorsText, num, one } from './words.ts';

/** `b` is null over bare ground, where `street` is the name of the street it belongs to. `busy` are the streets the panel lists. */
export function describe(lens: Lens, allowed: boolean, b: Building | null, zone: string | undefined, street: string | null, busy: Busy[]): Pick<Under, 'point' | 'title'> {
  const row = (r: string | null) => (r === null ? null : { row: r }), family = zone ? familyOf(zone) : null, place = family ? FAMILY_NAME[family] : b ? 'Edificio sin zonificación' : 'Calle o espacio libre';
  if (lens === 'height' && b) {
    if (!measured(b)) return { point: null, title: 'Nadie ha contado sus pisos' };
    const now = floorsOf(b.h), then = floorsOf(b.allowed);
    return { point: row(String(classOf(allowed ? then : now))), title: allowed && then > now ? `${floorsText(now)} hoy, ${then} con lo permitido` : `${floorsText(now)} hoy` };
  }
  if (lens === 'sun' && b) return b.sun ? { point: { b }, title: allowed ? `${one(b.sun.now)} h de sol hoy, ${one(b.sun.then)} después` : `${one(b.sun.now)} h de sol hoy` } : { point: null, title: 'Sol sin medir' };
  if (lens === 'streets' && street) {
    const s = busy.find((k) => k.n === street);
    return { point: row(s ? s.n : null), title: s ? `${shortName(street)}: ${allowed ? `+${num(s.v)} viviendas` : `${num(s.v)} viviendas`}` : shortName(street) };
  }
  return { point: lens === 'none' ? row(family) : null, title: place };
}
