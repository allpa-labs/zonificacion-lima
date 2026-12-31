// What the ordinances say about one point, worked out by the same engine as the main map, so both pages give one answer.
// The map's data (2 MB) is asked for the first time somebody chooses a place, never to draw the city.
import { at, indexDataset } from '../domain/dataset.ts';
import { assess, context, lotFor, evaluateBase, REF_LOT, type Assessment, type Ctx, streetDoubt } from '../domain/engine.ts';
import type { Dataset, LngLat, Rules } from '../domain/types.ts';
import { homeShare, lotUnder, openShare, SLENDER, smallest } from '../city/lot.ts';
import { FLOOR } from '../city/types.ts';
import { COVERED } from '../city/lima.ts';
import { familyOf } from '../city/looks.ts';
import type { Rule } from './words.ts';

export interface Books { D: Dataset; R: Rules }
let asked: Promise<Books> | undefined;
export const loadBooks = (base = './data/'): Promise<Books> => (asked ??= Promise.all(['data.json', 'rules.json'].map((f) => fetch(base + f).then((r) => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); })))
  .then(([d, R]) => ({ D: indexDataset(d), R })).catch((e) => { asked = undefined; throw e; }));

export interface Soil { zone: string; says: string; risk: number | null; ask: string | null }
export const soilAt = ({ D, R }: Books, p: LngLat): Soil | null => { const sz = at(D.soil, p)?.properties.sz, S = sz && R.soil[sz]; return S ? { zone: sz!, says: S.t, risk: S.risk, ask: S.risk >= 2 ? R.soil.ask : null } : null; };
export interface Law {
  c: Ctx; a: Assessment;
  /** lowest and highest base rule over every lot size; the figure for an ordinary lot; null where no number can be given */
  lo: number | null; hi: number | null; usual: number | null;
  /** the most any named route reaches, and which one */ top: number | null; route: string | null; /** every way above the base rule, the lowest first */ routes: { n: number; k: string }[]; /** the lot that the highest base figure needs */ from: number | null;
  /** the limit is our estimate, and how high the local plan could go */ guessed: boolean; upTo: number | null;
  /** two streets give two figures: the lower and the higher */ doubt: [number, number] | null;
  /** why the street may be wider or narrower than our figure, and the height another */ street: string | null;
  /** where the number comes from, and who signs what */ source: string | null; licence: string | null;
  soil: Soil | null;
  /** no figure for this very front: what the rest of its zone has, and why */ loose: number | null; why: string;
}
const ROUTE: Record<string, string> = { bono: 'dando a un parque', vis: 'si es vivienda de interés social', colin: 'si colinda con una zona más alta', colinx: 'si colinda con un edificio más alto', solo: 'si es solo vivienda' };

export function lawAt({ D, R }: Books, p: LngLat, /** the zone's figure on the tile */ usual?: number): Law {
  const c = context(D, R, p, true), a = assess(D, R, c, {}, null), o = a.o, ref = evaluateBase(R, c, { lot: REF_LOT }), green = evaluateBase(R, c, { park: true }).hi, only = evaluateBase(R, c, { res: true }).hi;
  const routes = [...a.rt.filter((r) => ROUTE[r.k]).map(({ n, k }) => ({ n, k })), { n: Math.max(green ?? 0, o.pmax ?? 0), k: 'bono' }, { n: only ?? 0, k: 'solo' }].filter((r) => o.hi != null && r.n > o.hi).sort((x, y) => x.n - y.n), best = routes.at(-1) ?? null;
  const own = ref.hi, n = usual ?? c.zf?.properties.tb ?? null;
  return {
    c, a, lo: o.lo, hi: o.hi, usual: own ?? n, top: best?.n ?? o.hi, route: best ? ROUTE[best.k] : null, routes,
    from: o.hi! > (o.lo ?? 0) ? lotFor(R, c, {}, o.hi!) : null, guessed: o.flag === 'estimate', upTo: o.flag === 'estimate' && o.max! > (o.hi ?? 0) ? o.max : null,
    doubt: o.flag === 'formula' && own != null && n != null && Math.abs(own - n) >= 3 ? [Math.min(own, n), Math.max(own, n)] : null,
    street: streetDoubt(R, c),
    source: (o.flag === 'estimate' ? null : o.steps.find((s) => /Ord|RIN/.test(s.s))?.s) ?? null, licence: COVERED.includes(c.d) ? c.d : null,
    soil: soilAt({ D, R }, p), loose: o.lo == null ? n : null, why: o.flag === 'formula' ? `Falta el ancho de esta calle, y de él sale la altura. Con la vía principal de la zona serían ${n} pisos` : `El plano de alturas no da un número para este frente. En otro frente de la misma zona marca ${n} pisos`,
  };
}

export interface Fit { lot: number; floors: number | null; /** the lot is under the smallest the table admits */ small: number | null; open: number; /** m² of building above ground, and homes */ built: number; homes: number; /** too thin a tower for that ground: the rule allows more than a lot this size can hold */ thin: boolean }
/** What an ordinary project fits on a lot of so many m²: the rule for that size, the ground it must leave open, the homes. */
export function fitOn({ R }: Books, c: Ctx, lot: number): Fit {
  const o = evaluateBase(R, c, { lot }), open = openShare(R, c, lot), min = smallest(R, c, lot), floors = min ? null : o.hi, built = floors ? lot * (1 - open / 100) * floors : 0, half = homeShare(c.z);
  return { lot, floors, small: min ?? (o.why === 'minlot' ? o.minlot! : null), open, built, homes: Math.floor((built * R.impact.saleable * half) / R.impact.flat_m2), thin: !!floors && floors * FLOOR > SLENDER * Math.sqrt(lot * (1 - open / 100)) };
}
/** `guess`: under a limit that is only our estimate */
export type Fitting = 'fits' | 'guess' | 'depends' | 'over';
export interface Judgement { fit: Fitting; says: string; /** the lot it would need */ lot: number }
/** Whether a building of so many floors on so much ground keeps to the rules, and what it would take. */
export function judge(b: Books, l: Law, floors: number, footprint: number): Judgement | null {
  if (l.lo == null) return l.loose ? { fit: floors <= l.loose ? 'guess' : 'depends', lot: lotUnder(b.R, l.c, footprint), says: l.why } : null;
  const lot = lotUnder(b.R, l.c, footprint), a = assess(b.D, b.R, l.c, { lot }, floors), o = a.o, top = l.doubt ? Math.max(l.top ?? 0, l.doubt[1]) : Math.max(l.top ?? 0, ...a.rt.map((r) => r.n)), low = l.doubt ? l.doubt[0] : o.lo;
  const most = Math.max(top, l.hi ?? 0, l.upTo ?? 0), over: Judgement = { fit: 'over', lot, says: `${o.lo != null && low! < most ? `Un lote de unos ${lot} m² admite ${low}, y lo` : 'Lo'} más que encontramos en las normas es ${most}${l.street ? '. Con otro ancho de vía podría ser más' : ''}` };
  if (floors > most) return over;
  const min = smallest(b.R, l.c, lot) ?? (o.lo == null ? o.minlot : null); if (min) return { fit: 'depends', lot, says: `Su lote sería de unos ${lot} m², y el mínimo aquí es ${min} m²` };
  const need = lotFor(b.R, l.c, {}, floors);
  if (floors <= low! && l.guessed) return { fit: 'guess', lot, says: `Nuestro estimado es ${low} pisos: el plano de alturas de aquí no lo encontramos en línea` };
  if (floors <= low!) return { fit: 'fits', lot, says: `Un lote de unos ${lot} m² admite ${low} pisos` };
  if (l.doubt && floors <= l.doubt[1]) return { fit: 'depends', lot, says: `Cabe solo si el lote da a la avenida más ancha` };
  if (floors <= o.hi!) return { fit: 'depends', lot, says: `Sin condiciones caben ${low}. Llega a ${o.hi} con vivienda y frente a una avenida ancha` };
  if (floors <= (l.hi ?? 0)) return { fit: 'depends', lot, says: `${need ? `Para ${floors} pisos piden un lote de ${need} m² o más.` : 'Pide un lote más grande.'} El suyo sería de unos ${lot} m² y admite ${low}` };
  const by = a.rt.find((r) => ROUTE[r.k] && r.n >= floors); if (by) return { fit: 'depends', lot, says: `Supera la norma base, ${low}. Cabe solo ${ROUTE[by.k]}` };
  const way = l.routes.find((r) => r.n >= floors); if (way) return { fit: 'depends', lot, says: `Supera la norma base, ${low}. Cabe solo ${ROUTE[way.k]}` };
  if (l.upTo && floors <= l.upTo) return { fit: 'depends', lot, says: `Nuestro estimado es ${low}, y el plano local podría llegar a ${l.upTo}` };
  return over;
}

/** What to say where there is no number of floors: missing data is never told as a rule. */
export function quiet(r: Rule, where?: { street?: string | null; district?: string }): { value: string; says: string } {
  if (!r) return where?.district && COVERED.includes(where.district) ? where.street ? { value: 'Es una calle', says: 'Toca un edificio o un lote para ver su regla' } : { value: 'Sin zona en el plano', says: 'El plano de zonificación no marca nada en este punto' } : { value: 'Sin datos aquí', says: `Alto conoce las reglas de ${COVERED.slice(0, -1).join(', ')} y ${COVERED.at(-1)}` };
  if (r.x) return { value: 'No tenemos esta regla', says: `Las normas de ${r.d} todavía no están en Alto` };
  const f = familyOf(r.z);
  if (f === 'open') return { value: 'Es un parque', says: 'La zona lo reserva como área verde' };
  if (f === 'public' || f === 'other') return { value: 'Tiene reglas propias', says: 'La zona no es de vivienda común: su altura se define con su propio reglamento' };
  return { value: 'Sin altura en el plano', says: 'La municipalidad la fija en el certificado de parámetros' };
}
