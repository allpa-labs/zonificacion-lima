// Street search: forgiving match, one entry per covered district (ported from the old page).
import { at } from './dataset';
import { KX, KY } from './geometry';
import type { Dataset, LngLat } from './types';

const STYPE: Record<string, string> = {
  av: 'avenida', avda: 'avenida', avenida: 'avenida', jr: 'jiron', jiron: 'jiron', calle: 'calle', ca: 'calle', cl: 'calle',
  psje: 'pasaje', pje: 'pasaje', pasaje: 'pasaje', prol: 'prolongacion', prolongacion: 'prolongacion', malecon: 'malecon', mlcn: 'malecon',
};
const SSYN: Record<string, string> = { gral: 'general', sta: 'santa', sto: 'santo', pdte: 'presidente', cnel: 'coronel', crnl: 'coronel', mcal: 'mariscal', dr: 'doctor' };
const SSTOP = new Set(['de', 'del', 'la', 'las', 'los', 'el', 'y']);
export const NOPE = 'No encontramos esa calle en San Isidro, Jesús María o Magdalena.';

const sNorm = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map((w) => SSYN[w] || w);
export function sParse(t: string) {
  const w = sNorm(t);
  let type: string | null = null;
  if (w.length && STYPE[w[0]]) { type = STYPE[w[0]]; w.shift(); }
  return { type, w };
}
// "salaverry 2431", "av. salaverry nro 2431": a house number at the end is not part of the street name
// (street names that start with a number, like "28 de Julio", are kept: only a trailing number is split off)
export function splitNum(t: string): { t: string; num: string | null } {
  const m = /^(.*?[a-zñáéíóúü.].*?)[\s,]+(?:#|n[°º.]?|nro\.?|n[uú]mero)?\s*(\d{1,5})\s*[a-z]?$/i.exec(String(t || '').trim());
  return m ? { t: m[1], num: m[2] } : { t, num: null };
}

export interface Street { n: string; names: string[]; d: string; b: [LngLat, LngLat]; type: string | null; w: string[]; ws: string[][] }

const sig = (it: { w: string[] }) => new Set(it.w.filter((x) => !SSTOP.has(x)));
const sub = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));
const gap = (a: Street, b: Street) => Math.max(0, (Math.max(a.b[0][0], b.b[0][0]) - Math.min(a.b[1][0], b.b[1][0])) * KX(a.b[0]), (Math.max(a.b[0][1], b.b[0][1]) - Math.min(a.b[1][1], b.b[1][1])) * KY);

/** One entry per avenue and district even when OSM uses two names for it ("Avenida General Salaverry" and
 *  "Avenida General Felipe Salaverry"): same type, same last word, one name's words inside the other's, stretches
 *  touching (under ~150 m apart). "Prolongación" streets stay separate. */
export function buildStreetIndex(D: Dataset): Street[] {
  const S = D.street_search;
  const raw: Street[] = S.items.map(([n, d, w, s, e, nn]) => { const p = sParse(n); return { n, names: [n], d: S.districts[d], b: [[w, s], [e, nn]], type: p.type, w: p.w, ws: [p.w] }; });
  const items: Street[] = [];
  for (const it of raw) {
    const A = sig(it);
    const m = items.find((x) => x.d === it.d && x.type === it.type && x.w[x.w.length - 1] === it.w[it.w.length - 1] && !x.w.includes('prolongacion') && !it.w.includes('prolongacion') && (sub(A, sig(x)) || sub(sig(x), A)) && gap(x, it) < 150);
    if (!m) { items.push(it); continue; }
    m.names.push(it.n); m.ws.push(it.w);
    m.b = [[Math.min(m.b[0][0], it.b[0][0]), Math.min(m.b[0][1], it.b[0][1])], [Math.max(m.b[1][0], it.b[1][0]), Math.max(m.b[1][1], it.b[1][1])]];
    if (it.w.length > m.w.length) { m.n = it.n; m.w = it.w; } // show the fuller name; search matches any of them
  }
  return items;
}

/** House numbers from OSM building tags (addresses.json): same street (any of its names), inside its stretch. */
export function addrFind(D: Dataset, it: Street, num: number): { n: number; p: LngLat } | null {
  const A = D.addr;
  if (!A) return null;
  const ok = A.streets.map((n) => {
    const p = sParse(n), S = new Set(p.w.filter((x) => !SSTOP.has(x)));
    return (!p.type || !it.type || p.type === it.type) && it.ws.some((W) => { const T = new Set(W.filter((x) => !SSTOP.has(x))); return W[W.length - 1] === p.w[p.w.length - 1] && (sub(S, T) || sub(T, S)); });
  });
  const pad = 0.001, b = it.b;
  let best: { n: number; p: LngLat } | null = null;
  for (const [si, n, x, y] of A.items) {
    if (!ok[si] || x < b[0][0] - pad || x > b[1][0] + pad || y < b[0][1] - pad || y > b[1][1] + pad) continue;
    if (!best || Math.abs(n - num) < Math.abs(best.n - num)) best = { n, p: [x, y] };
  }
  return best;
}

/** Up to 8 streets for the typed text, best first; null when there is nothing to search for. */
export function findStreets(items: Street[], D: Dataset, t: string): Street[] | null {
  const num = splitNum(t).num, p = sParse(splitNum(t).t), qw = p.w.filter((w) => !SSTOP.has(w));
  if (!qw.length) return null;
  const out: { it: Street; score: number }[] = [];
  for (const it of items) {
    let best = -1;
    for (const W of it.ws) {
      let ok = true, sc = 0;
      for (const w of qw) { const i = W.findIndex((x) => x.startsWith(w)); if (i < 0) { ok = false; break; } if (W[i] === w) sc += 2; if (i === 0) sc += 1; }
      if (ok && W.join(' ').startsWith(qw.join(' '))) sc += 2;
      if (ok) best = Math.max(best, sc);
    }
    if (best < 0) continue;
    let score = best;
    if (p.type && it.type === p.type) score += 3;
    if (num) { // the stretch (and district) that has that house number first
      const ad = addrFind(D, it, +num);
      if (ad && ad.n === +num) { score += 10; const df = at(D.districts, ad.p); if (df && df.properties.n === it.d) score += 2; }
    }
    out.push({ it, score });
  }
  const len = (it: Street) => Math.hypot(it.b[1][0] - it.b[0][0], it.b[1][1] - it.b[0][1]); // longer stretches (main avenues) first
  out.sort((a, b) => b.score - a.score || len(b.it) - len(a.it) || a.it.n.localeCompare(b.it.n, 'es'));
  return out.slice(0, 8).map((x) => x.it);
}

/** The two lines of a suggestion: "Avenida General Salaverry 2431" and "Jesús María · también …". */
export const suggestionParts = (it: Street, num: string | null) => ({
  name: `${it.n}${num ? ` ${num}` : ''}`,
  detail: `${it.d}${it.names.length > 1 ? ` · también ${it.names.filter((n) => n !== it.n).join(', ')}` : ''}`,
});
