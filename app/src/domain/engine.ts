// Rules engine: the same logic as scripts/engine.py, plus the person's inputs.
// Ported line by line from the old web/index.html; step texts must stay identical (tests/engine.parity.test.ts).
import { adjacent, at, bldAt, nearest, osmNear, type BldHit } from './dataset.ts';
import { dist, fmt, inPoly, KX, KY } from './geometry.ts';
import type { Dataset, Feature, Inputs, LngLat, PolyGeometry, RoadProps, Rules, ZoneProps } from './types.ts';

export const RES = ['RDB', 'RDM', 'RDA', 'RDMA', 'VT', 'CV', 'CZ', 'CM'];
/** The map colours the floors a 300 m² lot gets without bonuses (scripts/engine.py). */
export const REF_LOT = 300;

export interface Ctx {
  p: LngLat; zf: Feature<ZoneProps, PolyGeometry> | null; z: string | null; rb: string | null; d: string;
  plan: string | null; road: RoadProps | null; w: number | null; street: string; bld: BldHit | null;
  via?: 'tap' | 'geo' | 'addr' | 'link'; zones?: ZoneGroup[] | null;
}
export interface Step { t: string; s: string }
export interface Outcome {
  lo: number | null; hi: number | null; max: number | null; steps: Step[]; flag: 'none' | 'formula' | 'table' | 'plan' | 'estimate';
  table: { rows: any[]; hit: any } | null; pmax?: number | null; why?: string; minlot?: number;
  colin?: number; colinx?: { n: number; lv: number; d: number; id: string | number; src: string };
}
export interface Route { k: string; label: string; n: number; doc: string }
export interface Verdict { c: '' | 'ok' | 'warn' | 'over'; t: string; d: string; why?: [string, string][] }
export interface Assessment { o: Outcome; F: number | null; ref: { lo: number | null; hi: number | null } | null; needHi: number | null; rt: Route[]; v: Verdict }
export interface ZoneGroup { key: string; c: Ctx; n: number; d: number }
export interface LeadPart { c: Ctx; key: string; o: Outcome; front?: boolean }
export interface Lead { c: Ctx; parts: LeadPart[] | null; front?: LeadPart; moved?: boolean; ownFront?: boolean }
export interface VisResult { na?: boolean; n?: number | null; t?: string; cj?: number | null }

export const rangeTxt = (o: { lo: number | null; hi: number | null }) => (o.lo == null ? '—' : `${o.lo}${o.hi! > o.lo ? '–' + o.hi : ''}`);

export function context(D: Dataset, _R: Rules, p: LngLat, noBld = false): Ctx {
  const zf = at(D.zoning, p), pf = at(D.plan, p),
    rd = nearest(D.roads, p, 30) || (zf && zf.properties.w ? nearest(D.roads, p, 120) : null),
    st = nearest(D.streets, p, 40), df = at(D.districts, p);
  return {
    p, zf, z: zf ? zf.properties.z : null, rb: zf ? zf.properties.rb : null, d: (zf && zf.properties.d) || (df && df.properties.n) || '',
    plan: pf ? pf.properties.alt_code : null, road: rd ? rd.f.properties : null, w: rd ? rd.f.properties.w : null,
    street: st ? st.f.properties.n : rd ? rd.f.properties.n : '', bld: noBld ? null : bldAt(D, p),
  };
}

export function evaluateBase(R: Rules, c: Ctx, inp: Partial<Inputs>): Outcome {
  const out: Outcome = { lo: null, hi: null, max: null, steps: [], flag: 'none', table: null };
  const S = (t: string, s: string) => out.steps.push({ t, s });
  const code = c.z, L = inp.lot || null, park = !!inp.park, w = inp.w || c.w, st = (c.street || '').toLowerCase();
  if (!code) { S('No hay zonificación del IMP en este punto (calle, parque sin código o fuera del área).', ''); return out; }
  const zname = R.zone_names[code] || code;
  if (!RES.includes(code)) { S(`${code} (${zname}) no es una zona de vivienda ni de comercio: no tiene una altura de vivienda que comparar.`, 'IMP, zonificación vigente'); return out; }
  if (c.rb === 'OTHER' || !R.rulebooks[c.rb!]) { S(`Las normas de ${c.d || 'esta zona'} aún no están codificadas en el prototipo.`, R.rulebooks.OTHER.applies); return out; }
  const B = R.rulebooks[c.rb!], DR = R.districts && R.districts[c.d];
  const rD = DR ? (c.road ? 2 * DR.setbacks.avenida : 2 * DR.setbacks.calle) : 0;
  const rDtxt = DR
    ? `Retiros de ${c.d}: ${c.road ? DR.setbacks.avenida + ' m por lado en avenidas' : DR.setbacks.calle + ' m por lado en calles'} (${DR.setbacks.src}). Suponemos el mismo retiro en la vereda de enfrente.`
    : 'No sabemos los retiros (r) de esta vía; con ellos la altura sube. Tómalo como un mínimo.';
  const fml = (r: number) => (w ? { m: 1.5 * (w + r), n: Math.floor((1.5 * (w + r)) / 3) } : null);
  const formula = (r: number, src: string, rtxt: string) => {
    out.flag = 'formula';
    const f = fml(r);
    if (f) {
      out.lo = out.hi = out.max = f.n;
      S(`Altura = 1.5 × (a + r) = 1.5 × (${fmt(w!)} + ${r}) = ${Math.round(f.m)} m, unos ${f.n} pisos de 3 m.`, src);
      S(rtxt, inp.w ? 'Ancho de vía escrito por ti' : `Ancho: IMP, sistema vial metropolitano (${c.road ? c.road.ws : ''})`);
    } else S('Altura = 1.5 × (ancho de la vía + retiros). Esta calle no está en el sistema vial metropolitano: escribe su ancho arriba para calcularla.', src);
  };
  if (c.rb === 'ATN2') {
    const av20 = !!(w && w > 20);
    if (code === 'CZ' || code === 'CM') { formula(rD, B.sources.com, rDtxt); return out; }
    if (code === 'CV') {
      out.flag = 'table'; out.lo = 5; out.max = w! > 25 ? 7 : w! >= 20 ? 6 : 5; out.hi = L == null || L > 200 ? out.max : 5;
      S('Comercio vecinal: 5 pisos.', B.sources.com);
      if (out.max > 5) S(`En lotes de más de 200 m² frente a una avenida de ${fmt(w!)} m, con vivienda: hasta ${out.max} pisos.`, B.sources.com + ', nota 1');
      return out;
    }
    let T = B.zones[code];
    if (code === 'VT' && inp.res) { T = B.zones.RDM; S('Vivienda taller usada solo como vivienda: toma la altura de RDM según el lote.', B.sources.res + ', nota 2'); }
    const rows = T.rows.filter((r: any) => r.use !== 'Unifamiliar');
    const fl = (r: any): number | null => (r.floors === 'formula' ? (av20 ? (fml(rD) ? fml(rD)!.n : null) : park ? 15 : 10) : r.floors);
    const bon = (r: any) => (r.bonus ? r.bonus.floors : fl(r));
    const cond = park || av20;
    out.flag = 'table'; out.table = { rows: T.rows, hit: null };
    if (L) {
      const tol = (DR && DR.lot_tolerance) || 0;
      const r = [...rows].reverse().find((r: any) => L >= (1 - tol) * r.lot);
      if (r && L < r.lot) S(`Tu lote (${L} m²) es algo menor al mínimo de esa fila (${r.lot} m²), pero ${c.d} admite hasta ${Math.round(tol * 100)}% menos.`, DR.sources.tolerance);
      if (!r) {
        if (L > 90 && code !== 'RDA') { out.lo = out.hi = out.max = 3; S(`El lote (${L} m²) es menor al mínimo para multifamiliar (${rows[0].lot} m²): solo vivienda unifamiliar, 3 pisos.`, B.sources.notes); }
        else { out.why = 'minlot'; out.minlot = rows[0].lot; S(`El lote (${L} m²) es menor al mínimo de ${code} (${rows[0].lot} m²). Pide el certificado de parámetros.`, B.sources.res); }
        return out;
      }
      out.table.hit = r; out.lo = fl(r); out.max = Math.max(out.lo || 0, bon(r) || 0); out.hi = cond ? out.max : out.lo;
      if (r.bonus) out.pmax = out.max;
      S(`${code}, ${r.use.toLowerCase()} en lote de ${r.lot} m² o más: ${r.floors === 'formula' ? 'según la vía' : r.floors + ' pisos'}${r.bonus ? `; ${r.bonus.floors} frente a parque o avenida de más de 20 m` : ''}.`, B.sources.res);
      if (r.floors === 'formula') S(r.note + (av20 && fml(rD) ? ` Aquí: 1.5 × (${fmt(w!)} + ${rD}) = ${Math.round(fml(rD)!.m)} m, unos ${fml(rD)!.n} pisos${rD ? '' : ' (sin retiros)'}.` : ''), B.sources.res + ', nota 3');
    } else {
      const fls = rows.map(fl).filter((x: number | null) => x != null) as number[];
      out.lo = Math.min(...fls); out.max = Math.max(...rows.map((r: any) => bon(r) || 0)); out.hi = cond ? out.max : Math.max(...fls);
      if (rows.some((r: any) => r.bonus)) out.pmax = out.max;
      S(`${code}: de ${out.lo} a ${out.hi} pisos según el tamaño del lote. Escribe el área del lote para saber qué fila aplica.`, B.sources.res);
    }
    if (cond && out.hi! > out.lo!) S(`Incluye el bono por estar frente a ${park ? 'un parque' : `una avenida de ${fmt(w!)} m`}.`, B.sources.res + ', nota 1');
    return out;
  }
  // San Isidro and Magdalena ATN III: heights plan
  const isSI = c.rb === 'SI', Z = B.zones[code] || {}, minlot: number | null = Z.rows ? Z.rows[0].lot : null, scale: number[] | null = isSI ? B.scale[code] : null;
  const down = (n: number) => { if (!scale || !scale.includes(n)) return n; const i = scale.indexOf(n); return i > 0 ? scale[i - 1] : n; };
  const rset = isSI ? (c.road ? 10 : 6) : rD,
    rtxt = isSI ? `Retiros de San Isidro: ${c.road ? '5 m por lado en avenidas' : '3 m por lado en calles'} (RIN art. 8 y Anexo 01).` : rDtxt;
  if (c.plan === '1.5(a+r)' || (code === 'CM' && c.plan == null)) { formula(rset, c.plan ? B.sources.heights : B.sources.com, rtxt); return out; }
  if (c.plan === 'entorno' || c.plan === 'existente') {
    S(`El plano de alturas marca este frente como “${c.plan === 'entorno' ? 'según entorno' : 'altura existente'}”: no da un número de pisos. La municipalidad lo fija en el certificado.`, B.sources.heights);
    return out;
  }
  if (c.plan != null && /^\d+$/.test(c.plan)) {
    const n = +c.plan;
    out.flag = 'plan'; out.lo = out.hi = out.max = n;
    S(`El plano de alturas marca ${n} pisos en este frente.`, B.sources.heights);
    if (isSI && scale && minlot) {
      if (L && L < 0.9 * minlot) { out.lo = out.hi = out.max = down(n); S(`Tu lote (${L} m²) es menor al 90% del mínimo de ${code} (${minlot} m²): baja un escalón, a ${out.lo} pisos.`, B.sources.scale); }
      else if (!L && down(n) < n) { out.lo = down(n); S(`Si el lote tiene menos de ${Math.round(0.9 * minlot)} m² (90% del mínimo de ${code}), baja a ${down(n)} pisos.`, B.sources.scale); }
    }
    if (!isSI && code === 'CV' && inp.res) { out.max = out.hi = Math.max(n, 7); S('Si el edificio es solo vivienda, el comercio vecinal llega a 7 pisos.', 'Ord. 950-MML, especificación B.13'); }
    if (!isSI && code === 'CZ' && inp.res && !/s[aá]nchez carri/.test(st)) { out.max = out.hi = Math.max(n, 10); S('Si el edificio es solo vivienda, el comercio zonal llega a 10 pisos.', 'Ord. 950-MML, especificación B.13'); }
    bonuses(isSI, code, n, L, park, out, S, B, st);
    return out;
  }
  if (isSI && B.interior_estimate[code]) {
    const e = B.interior_estimate[code];
    out.flag = 'estimate'; out.lo = out.hi = L && L < 0.9 * minlot! ? down(e) : e; out.max = scale![scale!.length - 1];
    S(`Este frente no está en el plano metropolitano digitalizado. Estimado: ${out.hi} pisos; en ${code} el plano local puede marcar de ${scale![0]} a ${scale![scale!.length - 1]}.`, 'Plano local Ord. 212-MSI no disponible en línea. ' + B.interior_estimate._why);
    if (!L && down(e) < e) { out.lo = down(e); S(`Si el lote tiene menos de ${Math.round(0.9 * minlot!)} m² (90% del mínimo de ${code}), baja a ${down(e)} pisos.`, B.sources.scale); }
    bonuses(isSI, code, e, L, park, out, S, B, st);
    return out;
  }
  S(`Este frente no está en el plano de alturas digitalizado y ${code} no tiene una altura fija en la tabla: depende del plano local.`, B.sources.heights);
  return out;
}

/** Jesús María measures its streets on a plan of its own (VL-01) that we have not found online, and its figures are not always
 *  those of the metropolitan plan (Ord. 341-MML) we use. Says so wherever another width would give another height. */
export function streetDoubt(R: Rules, c: Ctx, inp: Partial<Inputs> = {}): string | null {
  if (c.d !== 'Jesús María' || inp.w) return null;
  const o = evaluateBase(R, c, inp); if (o.lo == null) return null;
  const [thin, wide] = [12, 40].map((w) => evaluateBase(R, c, { ...inp, w })); if (thin.lo === wide.lo && thin.hi === wide.hi) return null;
  if (c.w) return `Usamos ${fmt(c.w)} m de ancho de vía, del plan metropolitano. La municipalidad usa su propio plano, que no encontramos en línea, y vimos proyectos con otro ancho.`;
  return /^av/i.test(c.street) ? 'No tenemos el ancho de esta avenida. Si mide más de 20 m, podrían caber más pisos.' : null;
}

function bonuses(isSI: boolean, code: string, n: number, L: number | null, park: boolean, out: Outcome, S: (t: string, s: string) => void, B: any, st: string) {
  if (isSI && code === 'RDB' && n === 3 && (L == null || L >= 500)) { out.max = Math.max(out.max!, 4); out.pmax = 4; if (park && L! >= 500) out.hi = 4; S('Lote de 500 m² o más frente a parque: +1 piso retranqueado 3 m, sin azotea.', B.sources.park); }
  if (isSI && code === 'RDM' && n === 5 && (L == null || L >= 800)) { out.max = Math.max(out.max!, 7); out.pmax = 7; if (park && L! >= 800) out.hi = 7; S('Lote de 800 m² o más frente a parque: hasta 7 pisos, retranqueados desde el 6.º, sin azotea.', B.sources.park); }
  if (!isSI && code === 'RDB') { out.max = Math.max(out.max!, n + 1); out.pmax = n + 1; if (park) out.hi = Math.max(out.hi!, n + 1); S('Frente a parque: +1 piso.', 'Ord. 950-MML'); }
  if (isSI && code === 'RDB' && st.includes('angulo')) { out.lo = out.hi = out.max = 5; out.pmax = null; S('Calle Ricardo Angulo: 5 pisos, los 2 de arriba retranqueados 3 m.', 'RIN art. 5.10.i'); }
  if (isSI && code === 'RDM' && st.includes('lynch')) { out.lo = out.hi = out.max = 5; out.pmax = null; S('Calle Alberto Lynch: 5 pisos, los 2 de arriba retranqueados 3 m.', 'RIN art. 5.10.iii'); }
}

const EXISTING_RULE: Record<string, string> = { SI: 'RIN 523-MSI, art. 6.1, 6.3 y 6.8', MAG: 'Ord. 031-MDMM, art. 8.1.2' };
export function evaluate(D: Dataset, R: Rules, c: Ctx, inp: Partial<Inputs>): Outcome {
  const out = evaluateBase(R, c, inp), DR = R.districts && R.districts[c.d];
  const ex = c.rb === 'SI' ? 'SI' : c.d === 'Magdalena del Mar' ? 'MAG' : null;
  if (ex && out.lo != null && D.osm) {
    const own = out.hi!, nb = osmNear(D, c.p, 30).filter((x) => x.lv > own && x.d > 0);
    if (nb.length) {
      const t = nb[0], v = Math.min(t.lv, Math.floor((own + t.lv) / 2));
      if (v > own) {
        out.colinx = { n: v, lv: t.lv, d: Math.round(t.d), id: t.f.properties.id, src: EXISTING_RULE[ex] };
        out.steps.push({ t: `OpenStreetMap registra un edificio de ${t.lv} pisos a ${Math.round(t.d)} m. Si colinda de costado con tu lote y tiene licencia o conformidad de obra, la colindancia permitiría hasta ${v} pisos (promedio de ${own} y ${t.lv}, redondeado hacia abajo, sin pasar al edificio existente).`, s: EXISTING_RULE[ex] + '. Pisos: © OpenStreetMap (ODbL), sin verificar.' });
      }
    }
  }
  if (!DR || out.lo == null) return out;
  const S = (t: string, s: string) => out.steps.push({ t, s });
  if (DR.neighbour === 'normative' && c.zf) {
    const ref = !inp.lot && c.zf.properties.tb != null, own = ref ? c.zf.properties.tb! : out.hi!;
    const nb = adjacent(D, c.zf).filter((f) => f.properties.d === c.d && f.properties.tb != null && f.properties.tb > own).sort((a, b) => b.properties.tb! - a.properties.tb!);
    if (nb.length) {
      const t = nb[0].properties, v = Math.floor((own + t.tb!) / 2);
      if (v > own) {
        out.colin = v;
        S(`Colindancia: esta zona colinda con una ${t.z} que permite ${t.tb} pisos. Si tu lote colinda de costado con ella, puede llegar a ${v} pisos (promedio de ${own}${ref ? ', lo que permite un lote de 300 m² aquí,' : ''} y ${t.tb}, redondeado hacia abajo), sin azotea techada.`, 'Ord. 586-MDJM, art. 3.6, 10 y 12. Altura vecina calculada para un lote de 300 m².');
      }
    }
  }
  if (DR.rooftop) S(DR.rooftop, '');
  return out;
}

/* ---------- legal routes above the base rules ---------- */
export function visRoute(_D: Dataset, R: Rules, c: Ctx, inp: Partial<Inputs>): VisResult | null {
  const V = R.vis, code = c.z;
  if (!V || !code || !V.zones.includes(code)) return null;
  if (c.rb === 'SI' || c.rb === 'MAG3') return { na: true };
  if (c.rb !== 'ATN2') return null;
  const w = inp.w || c.w, DR = R.districts && R.districts[c.d], rD = DR ? (c.road ? 2 * DR.setbacks.avenida : 2 * DR.setbacks.calle) : 0, h = V.heights[code];
  if (!h) return { n: null, t: `${code}: la Ord. 2361 admite VIS aquí, pero con la altura de la zonificación.` };
  if (h === 'formula') {
    if (!w) return { n: null, t: 'VIS en ' + code + ': altura 1.5 × (ancho de vía + retiros) en cualquier calle. Escribe el ancho de la vía para calcularla.' };
    const n = Math.floor((1.5 * (w + rD)) / 3);
    return { n, t: `VIS en ${code}: 1.5 × (${fmt(w)} + ${rD}) = ${Math.round(1.5 * (w + rD))} m, unos ${n} pisos, frente a calle o avenida${rD ? '' : ' (sin retiros, un mínimo)'}.` };
  }
  const av = (w && w >= 20) || inp.park, n = av ? h.avenida_o_parque : h.calle;
  const L = inp.lot, cj = L ? [...V.conjunto_rdm].reverse().find((x: number[]) => L >= x[0]) : null;
  return { n, t: `VIS en ${code}: ${h.calle} pisos frente a calle, ${h.avenida_o_parque} frente a parque o avenida de 20 m o más${cj && cj[1] > n ? `; como conjunto residencial en lote de ${cj[0]} m² o más, ${cj[1]}` : ''}.`, cj: cj && cj[1] > n ? cj[1] : null };
}

/** Smallest lot area at which the base rules reach F floors, or null. */
export function lotFor(R: Rules, c: Ctx, inp: Partial<Inputs>, F: number): number | null {
  const B = R.rulebooks[c.rb!], T = B && B.zones && B.zones[c.z!], DR = R.districts && R.districts[c.d], tol = (DR && DR.lot_tolerance) || 0;
  const xs = new Set([201, 500, 800]);
  for (const r of (T && T.rows) || []) { xs.add(r.lot); xs.add(Math.ceil(r.lot * (1 - tol))); xs.add(Math.ceil(0.9 * r.lot)); }
  for (const L of [...xs].filter((x) => x >= 50).sort((a, b) => a - b)) { const o = evaluateBase(R, c, { ...inp, lot: L }); if (o.hi != null && o.hi >= F) return L; }
  return null;
}
export function assess(D: Dataset, R: Rules, c: Ctx, inp: Partial<Inputs>, F: number | null): Assessment {
  const o = evaluate(D, R, c, inp), a: Assessment = { o, F, ref: null, needHi: null, rt: [], v: { c: '', t: '', d: '' } };
  if (!inp.lot && o.lo != null && o.hi! > o.lo) {
    const r = evaluateBase(R, c, { ...inp, lot: REF_LOT });
    if (r.lo !== o.lo || r.hi !== o.hi) { a.ref = { lo: r.lo, hi: r.hi }; a.needHi = lotFor(R, c, inp, o.hi!); }
  }
  a.rt = routes(D, R, c, o, inp, a);
  a.v = verdict(D, R, c, o, F, a.rt, inp, a);
  return a;
}
export function routes(D: Dataset, R: Rules, c: Ctx, o: Outcome, inp: Partial<Inputs>, a: Pick<Assessment, 'ref' | 'needHi'>): Route[] {
  if (o.lo == null) return [];
  const ref = a && a.ref,
    lab = o.hi! > o.lo ? (inp.lot ? 'Norma base con tu lote y frente' : a && a.needHi ? `Norma base, lote de ${a.needHi} m² o más` : 'Norma base, lote grande') : 'Norma base';
  const r: Route[] = [{ k: 'base', label: lab, n: o.hi!, doc: 'El certificado de parámetros del lote debe decir esta altura.' }];
  if (ref && ref.hi != null && ref.hi < o.hi!) r.push({ k: 'ref', label: `Norma base, lote de ${REF_LOT} m²`, n: ref.hi, doc: 'Escribe el área del lote arriba para saber qué altura le toca.' });
  if (o.pmax! > o.hi! && inp.park) r.push({ k: 'bono', label: 'Con el bono por dar a un parque', n: o.pmax!, doc: 'El certificado de parámetros debe indicar el bono y la condición que lo da (parque, avenida ancha, lote grande o solo vivienda).' });
  const v = visRoute(D, R, c, inp);
  if (v && v.n && v.n > o.hi!) r.push({ k: 'vis', label: inp.vis ? 'Vivienda de interés social' : 'Solo si es vivienda de interés social', n: Math.max(v.n, v.cj || 0), doc: 'La licencia debe ser de un proyecto VIS con su declaración jurada, y al menos la mitad del área vendible debe ser VIS (Ord. 2361-2021, art. 5.1 y 5.3).' });
  if (o.colinx && o.colinx.n > o.hi!) r.push({ k: 'colinx', label: 'Regla del vecino más alto (edificio vecino)', n: o.colinx.n, doc: `Hay un edificio de ${o.colinx.lv} pisos mapeado en OpenStreetMap a ${o.colinx.d} m. La licencia debe indicar la colindancia; el edificio vecino debe colindar de costado y tener licencia o conformidad de obra (${o.colinx.src}).` });
  if (o.colin! > o.hi!) r.push({ k: 'colin', label: 'Regla del vecino más alto (zona vecina)', n: o.colin!, doc: 'La licencia debe indicar que usa la colindancia y el lote debe colindar de costado con la zona más alta (Ord. 586-MDJM).' });
  return r.sort((a, b) => a.n - b.n);
}
export function verdict(D: Dataset, R: Rules, c: Ctx, o: Outcome, F: number | null, rt: Route[], inp: Partial<Inputs>, a: Pick<Assessment, 'ref' | 'needHi'>): Verdict {
  if (o.lo == null) {
    if (o.why === 'minlot') return { c: 'warn', t: 'Lote menor al mínimo de esta zona', d: `La norma de ${c.z} pide un lote de al menos ${o.minlot} m² y no fija una altura para lotes más chicos. Pide el certificado de parámetros a la municipalidad para saber qué se puede construir.` };
    return { c: '', t: 'Sin altura que comparar', d: o.steps.length ? o.steps[o.steps.length - 1].t : 'No pudimos calcular una altura con las normas codificadas.' };
  }
  if (!F) return { c: '', t: 'Escribe los pisos anunciados', d: 'Te diremos si encajan con la norma y, si la pasan, qué regla tendría que usar el proyecto.' };
  if (F <= o.lo) return { c: 'ok', t: 'Dentro de la norma base', d: `Anunciado ${F}, permitido ${rangeTxt(o)}. Igual pide la licencia.` };
  const ref = a && a.ref;
  if (ref && F <= o.hi! && (ref.hi == null || F > ref.hi)) {
    const need = lotFor(R, c, inp, F);
    return { c: 'warn', t: 'Depende del tamaño del lote', d: `Anunciado ${F}. ${ref.hi == null ? `Un lote de ${REF_LOT} m² es menor al mínimo de esta zona.` : `En un lote de ${REF_LOT} m² se permiten ${ref.hi}.`} ${need ? `Para ${F} pisos, el lote debe tener al menos ${need} m².` : `Para ${F} pisos hace falta un lote más grande.`} Escribe el área del lote arriba para confirmarlo.` };
  }
  if (F <= o.hi!) return { c: 'ok', t: 'Dentro de la norma, según el lote', d: `Anunciado ${F}, permitido ${rangeTxt(o)} según el tamaño del lote y su frente.` };
  const ok = rt.filter((r) => r.k !== 'base' && r.k !== 'ref' && r.n >= F), baseN = a && a.needHi ? `${o.hi} en un lote de ${a.needHi} m² o más` : o.hi;
  const PH: Record<string, string> = { bono: 'con un bono', vis: 'si es vivienda de interés social', colin: 'con la regla del vecino más alto', colinx: 'con la regla del vecino más alto' };
  if (ok.length) return { c: 'warn', t: 'Más alto que la norma base: solo ' + (PH[ok[0].k] || ok[0].label.toLowerCase()), d: `Anunciado ${F}; la norma base permite ${baseN}. Es legal solo si la licencia usa esta regla: ${ok[0].doc}` };
  const top = Math.max(...rt.map((r) => r.n)), atn3 = c.rb === 'SI' || c.rb === 'MAG3', vr = visRoute(D, R, c, inp),
    needW = inp.vis && vr && !vr.na && vr.n == null && R.vis.heights[c.z!] === 'formula';
  if (needW) return { c: 'warn', t: 'Más alto que la norma base: falta el ancho de la vía', d: `Anunciado ${F}; la norma base permite ${baseN}. Si es vivienda de interés social, la altura sale de 1.5 × (ancho de vía + retiros): escribe el ancho de la calle arriba para saber si llega.` };
  // Neutral on purpose: the map cannot see the licence, and a taller building can be legal.
  const why: [string, string][] = [
    ['Una licencia anterior', 'si el edificio se aprobó cuando regían otras reglas, se revisa con las reglas de esa fecha.'],
    ['La regla del vecino más alto', 'en algunos casos un edificio puede subir para acercarse a la altura de un edificio o una zona vecina más alta.'],
    ['Un cambio de zonificación', 'una ordenanza pudo cambiar la zona de este lote y no estar en nuestros datos.'],
  ];
  if (atn3) why.push(['Una licencia de vivienda social', 'entre 2018 y 2023, unas reglas nacionales permitían edificios más altos si eran vivienda social (VIS).']);
  else if (vr && !vr.na && !inp.vis) why.push(['Vivienda social', 'si el edificio es vivienda de interés social (VIS), aquí las reglas pueden permitir más altura. Mira la línea de abajo.']);
  if (o.pmax! > o.hi! && !inp.park) why.push(['Un bono', `si el lote da a un parque, se pueden permitir hasta ${o.pmax} pisos. Si es así, marca la casilla de arriba.`]);
  if (o.flag === 'estimate') why.push(['Datos que nos faltan', 'aquí la altura es un estimado, porque el plano de alturas de esta parte de San Isidro no está publicado en internet.']);
  return { c: 'over', t: `${F} pisos es más de lo que muestran las reglas que tenemos para este lugar (hasta ${top}).`, d: 'Hay casos en que igual es legal: lo que decide es la licencia del edificio.', why };
}

/* A building outline can sit on more than one zone (e.g. a strip of the heights plan along the avenue and the
   interior behind it). Sample the outline on a ~3 m grid and group the points by zone, plan strip and rulebook. */
export function bldZones(D: Dataset, R: Rules, c: Ctx): ZoneGroup[] | null {
  const b = c.bld;
  if (!b || !b.f) return null;
  const f = b.f, [x0, y0, x1, y1] = f._b, kx = KX(c.p);
  let step = 3;
  while ((((x1 - x0) * kx) / step) * (((y1 - y0) * KY) / step) > 400) step *= 1.5;
  const G = new Map<string, ZoneGroup>();
  let tot = 0;
  for (let y = y0 + step / KY / 2; y < y1; y += step / KY)
    for (let x = x0 + step / kx / 2; x < x1; x += step / kx) {
      const q: LngLat = [x, y];
      if (!inPoly(q, f.geometry)) continue;
      const k = context(D, R, q, true), key = [k.z, k.plan, k.rb].join('|');
      let g = G.get(key);
      if (!g) { g = { key, c: k, n: 0, d: 1e9 }; G.set(key, g); }
      g.n++; tot++;
      const dd = dist(q, c.p);
      if (dd < g.d) { g.d = dd; g.c = k; }
    }
  // ignore slivers: a few points from an outline that only grazes a zone edge
  const gs = [...G.values()].filter((g) => g.n >= Math.max(3, 0.1 * tot)).sort((a, b) => b.n - a.n);
  for (const g of gs) g.c.bld = c.bld;
  return gs.length > 1 ? gs : null;
}
/* Which part of a multi-zone building leads the result. An interior estimate never leads when the same building
   also touches a mapped avenue frontage (heights plan): that is the height a building facing the avenue usually gets. */
export function zoneLead(_D: Dataset, R: Rules, c: Ctx, inp: Partial<Inputs>): Lead {
  if (!c.zones) return { c, parts: null };
  const parts: LeadPart[] = c.zones.map((g) => ({ c: g.c, key: g.key, o: evaluateBase(R, g.c, inp) })).filter((x) => x.o.lo != null);
  if (parts.length < 2) return { c, parts: null };
  for (const x of parts) x.front = x.c.plan != null && (x.o.flag === 'plan' || x.o.flag === 'formula');
  parts.sort((a, b) => +b.front! - +a.front!);
  const own = evaluateBase(R, c, inp), front = parts.find((x) => x.front), ownKey = [c.z, c.plan, c.rb].join('|');
  const lead = front && (own.flag === 'estimate' || own.lo == null) ? front.c : c;
  return { c: lead, parts, front, moved: lead !== c, ownFront: !!(front && front.key === ownKey) };
}
