// Compares Alto's answer with official documents. Pure: shared by the script and the test.
import { context, evaluateBase, streetDoubt, type Ctx } from '../src/domain/engine.ts';
import type { Dataset, LngLat, Rules } from '../src/domain/types.ts';
import { openShare } from '../src/city/lot.ts';

export type Tipo = 'certificado' | 'proyecto' | 'plano' | 'norma';
export type Estado = 'coincide' | 'difiere' | 'sin dato' | 'ubicación dudosa' | 'no comparable';
export interface Espera { zona?: string; pisos?: number; metros?: number; ancho?: number; libre?: number; plano?: string }
export interface Caso { id: string; tipo: Tipo; lugar: string; distrito: string; at: LngLat[]; lote?: number; ubicacion: string; documento?: string; fuente: string; nota?: string; noComparable?: string; espera: Espera }
export interface Fila { z: string; lote: number; pisos: number | null; parque?: number; libre: number }
export interface Libro { casos: Caso[]; norma: { documento: string; fuente: string; filas: Fila[] } }
export interface Prueba { id: string; tipo: Tipo; lugar: string; distrito: string; que: string; oficial: string; alto: string; estado: Estado; nota?: string }

/** The plan's figure is for a lot that meets the minimum of its zone. */
const LOTE_GRANDE = 1000;
/** Streets are measured to the centimetre in the papers and to the metre in the city's list. */
const TOL_ANCHO = 0.5;
const QUE: Record<keyof Espera, string> = { zona: 'zona', pisos: 'pisos', metros: 'pisos', ancho: 'ancho de vía', libre: 'área libre', plano: 'plano sin cifra' };

type Voto = { alto: string; estado: Estado };
const voto = (alto: string, ok: boolean | null): Voto => ({ alto, estado: ok == null ? 'sin dato' : ok ? 'coincide' : 'difiere' });

export function medir(R: Rules, c: Ctx, lote: number, k: keyof Espera, v: string | number): Voto {
  if (k === 'zona') return voto(c.z ?? 'sin zona', c.z ? c.z === v : null);
  if (k === 'ancho') return voto(c.w == null ? 'no tiene el ancho' : `${c.w} m`, c.w == null ? null : Math.abs(c.w - +v) <= TOL_ANCHO);
  if (k === 'libre') return voto(`${openShare(R, c, lote)}%`, openShare(R, c, lote) === v);
  const o = evaluateBase(R, c, { lot: lote });
  if (k === 'plano') return voto(o.lo == null ? `sin cifra (${c.plan ?? 'sin plano'})` : `${o.hi} pisos`, o.lo == null && c.plan === v);
  if (o.lo == null) return voto('no da cifra', null);
  const n = k === 'metros' ? Math.floor(+v / 3) : +v, txt = o.lo === o.hi ? `${o.hi}` : `${o.lo}–${o.hi}`;
  return voto(txt + (o.flag === 'estimate' ? ` (estimado, hasta ${o.max})` : '') + (streetDoubt(R, c, { lot: lote }) ? ' (avisa que el ancho es dudoso)' : ''), o.lo === n && o.hi === n);
}

/** One place may be known only roughly: it counts only when every candidate point gives the same outcome. */
export function juntar(vs: Voto[]): Voto {
  const altos = [...new Set(vs.map((v) => v.alto))].join(' / ');
  return { alto: altos, estado: new Set(vs.map((v) => v.estado)).size === 1 ? vs[0].estado : 'ubicación dudosa' };
}

const dice = (k: keyof Espera, v: string | number) => (k === 'metros' ? `${Math.floor(+v / 3)} (${v} m)` : k === 'ancho' ? `${v} m` : k === 'libre' ? `${v}%` : String(v));

export function correr(D: Dataset, R: Rules, L: Libro): Prueba[] {
  const out: Prueba[] = [];
  for (const q of L.casos) for (const [k, v] of Object.entries(q.espera) as [keyof Espera, string | number][]) {
    const all = q.at.map((p) => context(D, R, p, true)), inside = all.filter((c) => c.z); // a rough point in the middle of the street is no lot
    const r = juntar((inside.length ? inside : all).map((c) => medir(R, c, q.lote ?? LOTE_GRANDE, k, v)));
    out.push({ id: `${q.id}/${k}`, tipo: q.tipo, lugar: q.lugar, distrito: q.distrito, que: QUE[k], oficial: dice(k, v), alto: r.alto, estado: q.noComparable ? 'no comparable' : r.estado, nota: q.noComparable ?? q.nota });
  }
  for (const f of L.norma.filas) {
    const c = { p: [0, 0], zf: null, z: f.z, rb: 'ATN2', d: 'Jesús María', plan: null, road: null, w: null, street: '', bld: null } as Ctx, id = `norma-${f.z}-${f.lote}`, base = { tipo: 'norma' as const, lugar: `${f.z}, lote de ${f.lote} m²`, distrito: 'Jesús María' };
    const add = (k: string, que: string, oficial: string, v: Voto) => out.push({ id: `${id}/${k}`, ...base, que, oficial, ...v });
    if (f.pisos != null) add('pisos', 'pisos', `${f.pisos}`, medir(R, c, f.lote, 'pisos', f.pisos));
    if (f.parque != null) { const o = evaluateBase(R, c, { lot: f.lote, park: true }); add('parque', 'pisos frente a parque', `${f.parque}`, voto(`${o.hi}`, o.hi === f.parque)); }
    add('libre', 'área libre', `${f.libre}%`, medir(R, c, f.lote, 'libre', f.libre));
  }
  return out;
}

export const cuenta = (ps: Prueba[]) => { const n = { coincide: 0, difiere: 0, 'sin dato': 0, 'ubicación dudosa': 0, 'no comparable': 0 } as Record<Estado, number>; for (const p of ps) n[p.estado]++; return n; };
/** What changed against the accepted outcomes: a test fails on any of these, so a known miss does not block and a new one does. */
export function cambios(ps: Prueba[], base: Record<string, Estado>): string[] {
  const now = Object.fromEntries(ps.map((p) => [p.id, p.estado]));
  return [...new Set([...Object.keys(base), ...Object.keys(now)])].filter((k) => base[k] !== now[k]).map((k) => `${k}: antes ${base[k] ?? 'no existía'}, ahora ${now[k] ?? 'no existe'}`);
}
