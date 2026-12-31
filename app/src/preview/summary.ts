// What the one-page sheet says, in the words of the panel that was open. Pure text from numbers already worked out.
import type { Around } from '../city/around.ts';
import { footprintArea, type Beside, type Effect, type Proposal, type Shade } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { carsOf, homesIn } from '../city/flow.ts';
import type { Versus } from '../city/rule.ts';
import type { Look } from '../city/looks.ts';
import { How, type Building } from '../city/types.ts';
import type { Summary } from './Sheet.tsx';
import { changeName, whenText, type Change } from './changes.ts';
import { quiet, type Judgement, type Law } from './law.ts';
import { rangeText, rangeWhy } from './LawViews.tsx';
import { floorsText, hoursText, nextText, num, one, tens, zoneText, type Rule } from './words.ts';

const SOURCES = 'Zonificación del IMP; edificios de OpenStreetMap y Overture Maps; alturas estimadas de Google Open Buildings 2023 y 3D-GloBFP.';
const SUN = 'El sol se simula sin nubes el 21 de marzo.', sunOn = (day?: string) => SUN.replace('21 de marzo', day ?? '21 de marzo');
/** How much of what is allowed rests on our own estimate. */
const limits = (a: Around | null) => (a?.guessed ? [`En ${num(a.guessed)} de ${num(a.limited)} edificios el límite es nuestro estimado, no una cifra publicada.`] : []);
/** How much of what is around rests on counts and how much on a satellite. */
const heights = (list: Building[]) => { const c = list.filter((b) => b.how === How.counted).length, e = list.filter((b) => b.how === How.estimated).length; return `De ${num(list.length)} edificios cercanos, ${num(c)} tienen pisos contados y ${num(e)} estimados por satélite, que suele ver bajos los edificios altos.`; };

export interface Shown { place: string; around: Around | null; allowed: boolean; grown: number; rule: Rule; spot: { b: Building | null } | null; shades: Shade[] | null; p: Proposal | null; effect: Effect | null; beside: Beside | null; /** the full rule here, and what it says of the proposal */ law?: Law | null; j?: Judgement | null; /** the day the sun is measured */ day?: string; street?: string | null; versus: Versus | null; blocks: number; change: Change | null; look: Look }
const VERDICT = { fits: 'Cabe en altura', guess: 'Cabría, según nuestro estimado', depends: 'Depende del lote', over: 'Supera la altura permitida' };
/** The colours of a rule being tried. The second one is the scene's own, the same in every look. */
export const ruleKey = (l: Look): [string, string][] => [[l.added, 'Ya permitido'], ['#c9702f', 'Lo que suma'], [l.lost, 'Pierde 1 h de sol']];
export function summaryOf(o: Shown): Summary {
  const l = o.law, guess = l ? l.guessed || !!l.loose : !!o.rule?.e, permits = l?.lo != null ? `${rangeText(l)}${rangeWhy(l) ? ` ${rangeWhy(l)}` : ''}` : o.rule?.tb ? floorsText(o.rule.tb) : quiet(o.rule, { street: o.street, district: o.rule?.d }).value;
  const said = [...(guess ? [`El límite es nuestro estimado: ${l?.loose ? '' + l.why.charAt(0).toLowerCase() + l.why.slice(1) : 'el plano de alturas de esta parte no lo encontramos en línea'}. Pide el certificado de parámetros.`] : []), ...(l?.licence ? [`La zona la fija la Municipalidad de Lima; la licencia la da la de ${l.licence}.`] : []), ...(l?.source ? [`La altura sale de: ${l.source}.`] : [])];
  const near = heights(o.around?.list ?? []), change = o.change ? [`${changeName(o.change)}: Ordenanza ${o.change.num}-MML, ${whenText(o.change)}.${o.change.from || o.change.note ? '' : ' No hemos leído qué altura fija: el límite de aquí puede ser el anterior.'}`] : [];
  if (o.p?.block && o.versus) {
    const { today: a, changed: b } = o.versus, d = b.homes - a.homes, known = a.homes > 0 || b.homes > 0;
    return { place: o.place, about: `¿Qué cambia si ${o.blocks === 1 ? 'esta manzana pasa' : `estas ${o.blocks} manzanas pasan`} ${a.floors === null ? '' : `de ${a.floors} `}a ${floorsText(b.floors!)}?`,
      value: known ? (d ? `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${Math.abs(d) === 1 ? 'vivienda' : 'viviendas'}` : 'Las mismas viviendas') : floorsText(b.floors!), says: known ? 'frente a lo que ya permite la regla de hoy' : 'en cada edificio',
      compare: { heads: ['Regla de hoy', 'Nueva regla'], rows: [['Pisos permitidos', a.floors === null ? 'Sin dato' : num(a.floors), num(b.floors!)], ...(known ? [['Viviendas nuevas que cabrían', num(a.homes), num(b.homes)], ['Autos más en la hora punta', carsOf(a.homes).map(num).join(' a '), carsOf(b.homes).map(num).join(' a ')]] as [string, string, string][] : []), ['Vecinos que perderían 1 h de sol o más', num(a.dark), num(b.dark)]] }, key: ruleKey(o.look),
      notes: ['Es una prueba hecha en Alto, no una propuesta oficial. Supone que todo se construye hasta cada regla.', `Una vivienda ocupa 70 m². Los autos van de una cifra de Lima centro (JICA, 2012) a una de Estados Unidos. ${sunOn(o.day)}`, ...said, near, SOURCES] };
  }
  if (o.p) {
    const homes = Math.round(homesIn(footprintArea(o.p), o.p.floors, o.rule?.z)), n = o.effect?.lost.size ?? 0;
    const rows: [string, string][] = [[o.p.parts ? 'Planta de los edificios' : 'Planta del edificio', `${num(footprintArea(o.p))} m²`], ...(o.j ? [['Lote que necesitaría', `unos ${num(o.j.lot)} m²`] as [string, string]] : []), [guess ? 'Permitido, estimado' : 'La zona permite', permits]]; if (o.j) rows.unshift([VERDICT[o.j.fit], o.j.says]);
    if (homes) rows.push(['Cabrían', `${num(homes)} viviendas`], ['Autos en la hora punta', carsOf(homes).map(num).join(' a ')]); if (o.beside?.n) rows.push(['Pisos de sus vecinos', `${one(o.beside.floors)} en promedio`]); if (n) rows.push(['El vecino afectado más lejano', `a ${num(o.effect!.reach)} m`]);
    return { place: o.place, about: `¿Qué haría aquí ${o.p.parts ? `un grupo de edificios de ${floorsText(o.p.floors)}` : `un edificio de ${floorsText(o.p.floors)}`}?`, value: n ? num(n) : 'Ninguno', says: n ? `${n === 1 ? 'vecino perdería' : 'vecinos perderían'} 1 h de sol o más` : 'de sus vecinos perdería 1 h de sol', rows, key: [[o.look.added, 'Lo que se prueba'], [o.look.lost, 'Pierde 1 h de sol']],
      notes: [...change, o.p.parts && o.change?.note?.ejemplo ? o.change.note.ejemplo.nota : 'Es un edificio de prueba dibujado en Alto, no un proyecto.', ...said, sunOn(o.day), near, SOURCES] };
  }
  if (o.spot?.b) {
    const b = o.spot.b, now = floorsOf(b.h), rows: [string, string][] = [[guess ? 'Permitido, estimado' : 'Permitido', permits], ['Zona', zoneText(o.rule)]];
    if (b.sun) rows.push(['Sol promedio en sus paredes hoy', hoursText(b.sun.now)]); if (b.sun && o.allowed) rows.push(['Si todo creciera', hoursText(b.sun.then)]);
    if (o.allowed) for (const s of o.shades ?? []) rows.push([`Vecino: ${nextText(s).toLowerCase()}`, `le quitaría ${hoursText(s.lost)}`]);
    return { place: o.place, about: o.allowed ? '¿Qué puede pasar al lado de este edificio?' : '¿Qué hay aquí?', value: `${b.how === How.counted ? '' : 'Unos '}${floorsText(now)}`, says: b.how === How.counted ? 'tiene hoy, según OpenStreetMap' : b.how === How.estimated ? 'tiene hoy, estimados por satélite' : 'supuestos: nadie los ha contado', rows, ...(o.allowed ? grown(o.look) : {}), notes: [...change, ...said, sunOn(o.allowed ? o.day : undefined), near, SOURCES] };
  }
  const a = o.around, rows: [string, string][] = a ? [['Edificios a 400 m', num(a.n)], ['Pisos en promedio hoy', one(a.floorsNow)], ...(o.allowed ? [['Pisos con lo permitido', one(a.floorsThen)], ['Edificios que podrían crecer', num(a.grow)]] as [string, string][] : []), ...(a.hours !== null ? [['Sol en las paredes hoy', hoursText(a.hours)]] as [string, string][] : [])] : [];
  if (o.change) return { place: o.place, about: changeName(o.change), value: 'Aprobado por Lima', says: `${whenText(o.change)}, Ordenanza ${o.change.num}-MML. ${o.change.note?.postura ?? `No sabemos qué opinó la Municipalidad de ${o.change.district}.`}`, rows, notes: [...(o.change.note?.dice ?? []), ...(o.change.note?.falta ? [o.change.note.falta] : []), near, SOURCES] };
  return { place: o.place, about: o.allowed ? '¿Qué cambiaría si se construye todo lo permitido?' : '¿Cómo es el barrio hoy?', value: o.allowed ? `+${tens(a?.homes ?? 0)}` : `${one(a?.floorsNow ?? 0)} pisos`, says: o.allowed ? 'viviendas cabrían a 400 m' : 'tienen los edificios en promedio, a 400 m', rows, ...(o.allowed ? grown(o.look) : {}), notes: [...(o.allowed ? limits(a) : []), SUN, near, SOURCES] };
}
const grown = (l: Look): Pick<Summary, 'key'> => ({ key: [[l.added, 'Lo que la zona deja crecer']] });
