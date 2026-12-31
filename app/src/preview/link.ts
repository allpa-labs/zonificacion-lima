// A link opens the page on the same scene. Everything a link says is optional, and what it says badly is ignored.
//   v    where it looks: lng,lat,distance,tilt,turn (metres and degrees)      n  the name in the search box
//   capa zonas|alturas|luz|calles|entorno     g  0..100, how much has grown     h  hour     dia  mar|jun|dic, the 21st of that month     estilo  luna|linea     plano 1
//   p    a building or a place: lng,lat                 f  with p: try a building of so many floors there
//   e    a drawn building: floors;lng,lat;dx,dy;…       corners in decimetres from the first
//   r    another rule: floors;lng,lat;lng,lat;…         a point inside each block
//   cambio  the id of a zoning change (data/cambios.json)     ejemplo 1  with the example that change carries
import { ringArea } from '../city/grid.ts';
import { BOX } from '../city/lima.ts';
import type { Season } from '../city/season.ts';
import type { Lens } from '../city/scene/scene.ts';
import type { Look } from '../city/looks.ts';

export type At = [lng: number, lat: number];
export interface Scenario {
  view?: { at: At; distance: number; tilt: number; turn: number }; name?: string;
  lens?: Lens; grown?: number; hour?: number; season?: Season; /** the link asked for more floors than we try */ clipped?: boolean; look?: Look['id']; plan?: boolean;
  place?: At; floors?: number;
  drawn?: { floors: number; at: At; /** decimetres from the first corner */ ring: number[] };
  rule?: { floors: number; blocks: At[] };
  change?: string; example?: boolean;
}
const LAYER: Record<Lens, string> = { none: 'zonas', height: 'alturas', sun: 'luz', streets: 'calles', services: 'entorno' };
const near = ([x, y]: number[]) => x > BOX[0] && x < BOX[2] && y > BOX[1] && y < BOX[3];
const nums = (s: string | null | undefined, n: number): number[] | null => { const v = (s ?? '').split(',').map((t) => (t.trim() ? Number(t) : NaN)); return v.length === n && v.every(Number.isFinite) ? v : null; };
const at = (s: string | null | undefined): At | null => { const v = nums(s, 2); return v && near(v) ? (v as At) : null; };
const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const whole = (s: string | null | undefined, lo: number, hi: number): number | null => { const v = nums(s, 1); return v && v[0] >= lo && v[0] <= hi ? Math.round(v[0]) : null; };
export const MOST = 30;

export function read(search: string): Scenario {
  const Q = new URLSearchParams(search), o: Scenario = {};
  const v = nums(Q.get('v'), 5); if (v && near(v)) o.view = { at: [v[0], v[1]], distance: within(v[2], 900, 8000), tilt: within(v[3], 0, 74), turn: v[4] };
  const n = Q.get('n')?.trim(); if (n) o.name = n.slice(0, 80);
  const lens = (Object.keys(LAYER) as Lens[]).find((l) => LAYER[l] === Q.get('capa')); if (lens) o.lens = lens;
  const g = whole(Q.get('g'), 0, 100); if (g !== null) o.grown = g / 100;
  const h = nums(Q.get('h'), 1); if (h) o.hour = within(Math.round(h[0] * 2) / 2, 7, 17);
  const day = Q.get('dia'); if (day === 'jun' || day === 'dic') o.season = day;
  const look = Q.get('estilo'); if (look === 'luna' || look === 'linea' || look === 'sol') o.look = look;
  if (Q.get('plano') === '1') o.plan = true;
  const p = at(Q.get('p')); if (p) { o.place = p; const f = whole(Q.get('f'), 1, 200); if (f) { o.floors = Math.min(MOST, f); if (f > MOST) o.clipped = true; } }
  const e = Q.get('e')?.split(';'); if (e) { const f = whole(e[0], 1, MOST), a = at(e[1]), ring = e.slice(2).map((q) => nums(q, 2)); if (f && a && ring.length >= 2 && ring.length < 60 && ring.every((q) => q && Math.abs(q[0]) < 5000 && Math.abs(q[1]) < 5000) && ringArea([0, 0, ...(ring as number[][]).flat()]) > 2000 /* 20 m² */) o.drawn = { floors: f, at: a, ring: (ring as number[][]).flat() }; }
  const r = Q.get('r')?.split(';'); if (r) { const f = whole(r[0], 1, MOST), blocks = r.slice(1, 13).map(at).filter((q): q is At => !!q); if (f && blocks.length) o.rule = { floors: f, blocks }; }
  const c = Q.get('cambio'); if (c && /^[\w-]{1,40}$/.test(c)) { o.change = c; if (Q.get('ejemplo') === '1') o.example = true; }
  return o;
}

const deg = (v: number) => String(Math.round(v * 1e6) / 1e6), pair = (p: At) => `${deg(p[0])},${deg(p[1])}`;
/** The part after the question mark, readable and as short as it can be. */
export function write(o: Scenario): string {
  const q: [string, string][] = [], add = (k: string, v: string | null | undefined | false) => { if (v) q.push([k, v]); };
  add('cambio', o.change); add('ejemplo', !!o.example && '1');
  if (o.place) { add('p', pair(o.place)); add('f', o.floors ? String(o.floors) : null); }
  if (o.drawn) { const r = o.drawn.ring; add('e', [o.drawn.floors, pair(o.drawn.at), ...Array.from({ length: r.length / 2 }, (_, i) => `${r[i * 2]},${r[i * 2 + 1]}`)].join(';')); }
  if (o.rule) add('r', [o.rule.floors, ...o.rule.blocks.map(pair)].join(';'));
  add('capa', o.lens && o.lens !== 'none' ? LAYER[o.lens] : null); add('g', o.grown ? String(Math.round(o.grown * 100)) : null); add('h', o.hour !== undefined && o.hour !== 15.5 ? String(o.hour) : null);
  add('dia', o.season !== 'mar' ? o.season : null); add('estilo', o.look !== 'sol' ? o.look : null); add('plano', !!o.plan && '1');
  if (o.view) add('v', [deg(o.view.at[0]), deg(o.view.at[1]), Math.round(o.view.distance), Math.round(o.view.tilt), Math.round(o.view.turn)].join(','));
  add('n', o.name);
  return q.map(([k, v]) => `${k}=${encodeURIComponent(v).replace(/%2C/g, ',').replace(/%3B/g, ';').replace(/%20/g, '+')}`).join('&');
}
/** Does it show something in particular, or only a place to start from? */
export const isScene = (o: Scenario) => !!(o.view || o.place || o.drawn || o.rule || o.change);
/** Whoever follows a link came to see something: no guide, whatever part of the scene it names. */
export const asksFor = (o: Scenario) => isScene(o) || !!(o.lens || o.grown || o.hour !== undefined || o.season || o.plan);
