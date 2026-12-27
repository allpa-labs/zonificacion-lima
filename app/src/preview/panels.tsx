// What the panel says: one question at a time, or one building. All copy is Spanish; all figures come from the tiles.
import { useMemo } from 'react';
import { footprintArea, type Beside, type Effect, type Proposal } from '../city/facts.ts';
import { CLASSES, classOf, floorsOf, hundred, lattice, measured, threadOrder, threads, type Mix } from '../city/figures.ts';
import { homesIn, homesAdded, TRIPS, type Route } from '../city/flow.ts';
import { healthOf, TRIPS_MAX, FITS, PARTLY, type Health, type Reading } from '../city/health.ts';
import { FAMILIES, familyOf, type Family, type Look } from '../city/looks.ts';
import type { CityScene, Lens } from '../city/scene/scene.ts';
import { shortName } from '../city/scene/scene.ts';
import { FLOOR, How, type Building } from '../city/types.ts';
import { Headline, Legend, Ranking, Split, Stats } from './ui/controls.tsx';
import { Elevation } from './ui/Elevation.tsx';
import { Radar } from './ui/Radar.tsx';
import { CloseIcon, DrawIcon, PlanIcon } from './ui/icons.tsx';

const FAMILY_NAME: Record<Family, string> = { low: 'Vivienda baja', mid: 'Vivienda media', high: 'Vivienda alta', shops: 'Comercio', public: 'Salud, escuelas y otros', open: 'Parque', other: 'Reglamento especial' };
const CLASS_NAME = ['1–2', '3–5', '6–9', '10–15', '16+'];
const AROUND = 400;
const num = (v: number) => Math.round(v).toLocaleString('es-PE'), tens = (v: number) => num(Math.round(v / 10) * 10), one = (v: number) => v.toLocaleString('es-PE', { maximumFractionDigits: 1 });
export const floorsText = (n: number) => `${n} ${n === 1 ? 'piso' : 'pisos'}`;
const mean = (list: Building[], of: (b: Building) => number) => (list.length ? list.reduce((a, b) => a + of(b), 0) / list.length : 0);
const svg = (html: string) => ({ __html: html });

export interface Around { n: number; known: number; /** average floors of the buildings with a known height */ floorsNow: number; floorsThen: number; grow: number; homes: number; dark: number | null; hours: number | null; mix: Mix[]; families: [Family, number][]; list: Building[]; streets: { n: string; v: number; x: number; y: number }[] }
/** Everything the panel needs about the buildings around the point in view. */
export function lookAround(s: CityScene): Around {
  const c = s.controls.target, list = s.near().filter((b) => b.zone && Math.hypot(b.r[0] - c.x, b.r[1] - c.y) < AROUND), known = list.filter(measured), sunny = list.filter((b) => b.sun);
  const count = new Map<Family, number>(); for (const b of list) count.set(familyOf(b.zone), (count.get(familyOf(b.zone)) ?? 0) + 1);
  const best = new Map<string, { n: string; v: number; x: number; y: number }>();
  for (const t of s.loaded()) for (const r of t.streets) if (r.n) r.load?.forEach((v, i) => { const x = (r.p[i * 2] + r.p[i * 2 + 2]) / 2, y = (r.p[i * 2 + 1] + r.p[i * 2 + 3]) / 2; if (v > (best.get(r.n!)?.v ?? 9) && Math.hypot(x - c.x, y - c.y) < AROUND) best.set(r.n!, { n: r.n!, v, x, y }); });
  return {
    n: list.length, known: known.length, floorsNow: mean(known, (b) => b.h / FLOOR), floorsThen: mean(known, (b) => b.allowed / FLOOR), list, mix: hundred(known), grow: list.filter((b) => b.allowed > b.h + 1).length, homes: list.reduce((a, b) => a + homesAdded(b), 0),
    dark: sunny.length ? sunny.filter((b) => b.sun!.lost >= 1).length : null, hours: sunny.length ? sunny.reduce((a, b) => a + b.sun!.now, 0) / sunny.length : null,
    families: FAMILIES.filter((f) => count.has(f)).map((f) => [f, count.get(f)!]), streets: [...best.values()].sort((a, b) => b.v - a.v).slice(0, 5),
  };
}

/** What is pointed at, as one word for the row that shows it. A building is itself. */
export type Point = { row: string } | { b: Building };
export function LensPanel({ lens, allowed, look, a, at, onPoint, onStreet }: { lens: Lens; allowed: boolean; look: Look; a: Around; /** pointed at from here or from the model */ at: Point | null; onPoint: (p: Point | null) => void; onStreet: (x: number, y: number) => void }) {
  const on = at && 'row' in at ? at.row : null, point = { on, onPoint: (row: string | null) => onPoint(row === null ? null : { row }) };
  if (lens === 'none') return <>
    <h2>¿Qué se puede construir aquí?</h2>
    {allowed ? <Headline value={`+${tens(a.homes)}`}>viviendas cabrían si todo creciera hasta lo permitido</Headline> : <Headline value={num(a.grow)}>de {num(a.n)} edificios podrían crecer</Headline>}
    {(() => { const items = a.families.map(([f, n]) => ({ id: f as string, name: FAMILY_NAME[f], colour: look.id === 'sol' ? look.blocks[f] : LEGEND[f], value: num(n), share: n })); return <><Split items={items} {...point} /><Legend items={items} {...point} /></>; })()}
    <p>{look.id === 'sol' ? 'Edificios en cada zona. El suelo lleva los mismos colores.' : 'Edificios en cada zona. Con el estilo Sol, el suelo lleva estos colores.'}</p>
  </>;
  if (lens === 'height') {
    const share = CLASSES.map((_, i) => a.mix.filter((m) => classOf(allowed ? m.allowed : m.now) === i).length), low = share[0] + share[1];
    return <>
      <h2>¿Qué tan alto es el barrio?</h2>
      <Headline value={`${low} %`}>{allowed ? 'seguiría con 5 pisos o menos si todo creciera' : 'de los edificios tiene 5 pisos o menos'}</Headline>
      <div className="lattice" role="img" data-on={on ?? undefined} onPointerMove={(e) => { if (e.pointerType === 'mouse') point.onPoint((e.target as Element).getAttribute('class')?.match(/^k(\d)$/)?.[1] ?? null); }} onPointerLeave={() => point.onPoint(null)} aria-label={CLASS_NAME.map((n, i) => `${n} pisos: ${share[i]} %`).join(', ')} dangerouslySetInnerHTML={svg(lattice(a.mix, allowed ? 'allowed' : 'now'))} />
      <Legend inline {...point} items={CLASS_NAME.map((name, i) => ({ id: String(i), name, colour: CLASSES[i].c, value: `${share[i]} %` }))} />
      <p>Cada punto es 1 % de los {num(a.known)} edificios con altura contada o estimada. {allowed ? 'El halo es lo que podrían crecer.' : 'Más grande, más pisos.'}</p>
    </>;
  }
  if (lens === 'sun') return <>
    <h2>¿Quién perdería sol?</h2>
    {a.dark === null ? <p>Aquí todavía no medimos el sol.</p> : <>
      {allowed ? <Headline value={num(a.dark)}>de {num(a.n)} edificios perderían 1 h de sol o más</Headline> : <Headline value={`${one(a.hours!)} h`}>de sol reciben hoy las paredes, en promedio</Headline>}
      <Threads list={a.list} b={at && 'b' in at ? at.b : null} onPoint={onPoint} />
      <ul className="legend inline pair"><li><i style={{ background: '#e2ab2f' }} />Hoy</li><li><i style={{ background: look.lost }} />Con lo permitido</li></ul>
      <p>Cada hilo es un edificio, del más oscuro al más soleado, de 0 a 7 horas.</p></>}
  </>;
  return <>
    <h2>¿Qué calles se llenarían primero?</h2>
    {a.streets.length ? <><Headline value={shortName(a.streets[0].n)}>recibiría los viajes de más viviendas nuevas</Headline>
      <Ranking {...point} rows={a.streets.map((s) => ({ id: s.n, name: shortName(s.n), value: s.v, text: `+${num(s.v)}`, onClick: () => onStreet(s.x, s.y) }))} />
      <p>Viviendas nuevas que saldrían por ahí hacia la avenida más cercana, si todo creciera hasta lo permitido. Compara calles; no cuenta autos.</p></> : <p>Aquí ninguna calle recibiría muchas viviendas nuevas.</p>}
  </>;
}
/** One thread per building. Pointing at a thread marks its building in the model, and the other way round. */
function Threads({ list, b, onPoint }: { list: Building[]; b: Building | null; onPoint: (p: Point | null) => void }) {
  const order = useMemo(() => threadOrder(list), [list]), drawing = useMemo(() => svg(threads(list, 248, 108)), [list]), k = b ? order.indexOf(b) : -1, x = ((k + 0.5) / order.length) * 100;
  return <div className="threads" role="img" aria-label="Horas de sol de cada edificio, hoy y con lo permitido" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), q = order[Math.floor(((e.clientX - r.left) / r.width) * order.length)]; if (q) onPoint({ b: q }); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onPoint(null); }}>
    <div dangerouslySetInnerHTML={drawing} />
    {k >= 0 && <span className="thread" style={{ left: `${x}%` }}><em data-side={x > 50 ? 'left' : 'right'}>{one(b!.sun!.now)} h hoy, {one(b!.sun!.then)} h después</em></span>}
  </div>;
}
const LEGEND: Record<Family, string> = { low: '#d5da94', mid: '#b3c17f', high: '#8ea672', shops: '#e3c573', public: '#c0b8d2', open: '#6f8f61', other: '#d3d6cd' };

const KNOWN: Record<How, string> = { [How.counted]: 'contados en la calle', [How.estimated]: 'estimados por satélite', [How.unknown]: 'supuestos: nadie los ha contado' };
export type Rule = { z: string; d: string; tb?: number; tm?: number } | null;
const zoneText = (r: Rule) => (r ? `${FAMILY_NAME[familyOf(r.z)]}, ${r.z}` : 'Sin zonificación en nuestros datos');

export function PlacePanel({ b, rule, onTry, onClose }: { b: Building | null; rule: Rule; onTry: () => void; onClose: () => void }) {
  const now = b ? floorsOf(b.h) : 0, may = (b ? b.floorsAllowed : rule?.tb) ?? 0, more = b ? floorsOf(b.allowed) - now : 0, homes = b ? Math.round(homesAdded(b)) : 0;
  return <>
    <div className="top"><h2>{b ? 'Este edificio' : 'Este lugar'}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    {b ? more > 0 ? <Headline value={`+${more}`}>{more === 1 ? 'piso más podría tener' : 'pisos más podría tener'}</Headline> : <Headline value={floorsText(now)}>{!may ? 'y la zona no fija un número de pisos' : now > may ? `más de los ${may} que la zona permite hoy en un lote común` : now === may ? 'y ya llegó a lo que permite la zona' : 'y ocupa muy poco terreno para crecer'}</Headline>
      : <Headline value={rule?.tb ? floorsText(rule.tb) : 'Sin edificio'}>{rule?.tb ? 'permite la zona en un lote común' : 'La zona no fija un número de pisos'}</Headline>}
    <div className="side">
      <Elevation now={now} allowed={may || undefined} most={rule?.tm} />
      <Stats rows={[...(b ? [['Hoy', <>{floorsText(now)}<small>{KNOWN[b.how]}</small></>] as [string, React.ReactNode]] : []), ...(may ? [['Permitido', <>{floorsText(may)}{rule?.tm && rule.tm > may && <small>hasta {rule.tm} en algunos lotes</small>}</>] as [string, React.ReactNode]] : []), ...(homes > 0 ? [['Cabrían', `${num(homes)} ${homes === 1 ? 'vivienda' : 'viviendas'} más`] as [string, React.ReactNode]] : []), ...(b?.sun ? [['Sol en sus paredes', <>{one(b.sun.now)} h<small>{one(b.sun.then)} h si todo creciera</small></>] as [string, React.ReactNode]] : [])]} />
    </div>
    <p>{zoneText(rule)}</p>
    <div className="more"><button onClick={onTry}><DrawIcon />{b ? 'Probar otro edificio aquí' : 'Dibujar un edificio aquí'}</button></div>
  </>;
}

const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]);
/** The same proposal under each lens: one answer about what it does around it. */
function answer(lens: Lens, p: Proposal, rule: Rule, effect: Effect | null, beside: Beside, route: Route | null): { value: string; says: string; more?: string } {
  if (lens === 'sun') {
    const n = effect?.lost.size ?? 0;
    return n ? { value: num(n), says: `${n === 1 ? 'vecino perdería' : 'vecinos perderían'} 1 h de sol o más`, more: `El más lejano está a ${num(effect!.reach)} m.` } : { value: 'Ninguno', says: 'de sus vecinos perdería 1 h de sol' };
  }
  if (lens === 'height') {
    if (!beside.n) return { value: 'Sin datos', says: 'Nadie ha contado los pisos de sus vecinos' };
    const d = Math.round(p.floors - beside.floors);
    return { value: d ? `${d > 0 ? '+' : '−'}${floorsText(Math.abs(d))}` : 'Igual', says: `${d ? (d > 0 ? 'sobre el' : 'bajo el') : 'que el'} promedio de sus vecinos, ${one(beside.floors)} pisos`, more: beside.taller ? `${num(beside.taller)} de los ${num(beside.n)} con altura conocida a 100 m ${beside.taller === 1 ? 'es más alto' : 'son más altos'}.` : `Sería el más alto entre los ${num(beside.n)} con altura conocida a 100 m.` };
  }
  if (lens === 'streets') {
    const homes = Math.round(homesIn(footprintArea(p), p.floors, rule?.z)), by = route?.streets.map(shortName).slice(0, 3) ?? [], to = route?.avenue ? shortName(route.avenue) : 'la avenida', cars = TRIPS.map((t) => Math.round(homes * t));
    if (!homes) { const f = rule && familyOf(rule.z); return { value: 'Sin cálculo', says: !f ? 'No tenemos la zonificación de este lugar' : f === 'other' ? 'La zona tiene su propio reglamento de vivienda' : 'La zona no es para vivienda', more: 'Solo calculamos los viajes de viviendas.' }; }
    return { value: num(homes), says: `${homes === 1 ? 'vivienda cabría' : 'viviendas cabrían'} en tu edificio`, more: `${route ? (route.metres > 1 && by.length ? `Saldrían por ${list(by)} hasta ${to}, a ${num(route.metres)} m.` : `Saldrían directo a ${to}.`) : 'No encontramos su salida a una avenida.'}${cars[1] ? ` En la hora punta serían entre ${cars[0]} y ${cars[1]} viajes en auto.` : ''}` };
  }
  if (!rule?.tb) return { value: 'Sin límite fijo', says: 'La zona no fija un número de pisos' };
  const most = Math.max(rule.tb, rule.tm ?? 0);
  return p.floors <= rule.tb ? { value: 'Cabe', says: `La zona permite ${floorsText(rule.tb)}` } : p.floors > most ? { value: 'No cabe', says: `El máximo de la zona es ${floorsText(most)}` } : { value: 'Depende', says: `Lo usual es ${rule.tb}. Algunos lotes llegan a ${most}` };
}

const READING: Record<Reading, { name: string; lens: Lens; /** said when this is the one that weighs most */ weighs: string }> = {
  neighbours: { name: 'Vecinos', lens: 'sun', weighs: 'el sol que quita a sus vecinos' }, open: { name: 'Calle', lens: 'sun', weighs: 'la sombra sobre la calle' }, traffic: { name: 'Tránsito', lens: 'streets', weighs: 'los autos que sumaría' },
  rule: { name: 'Norma', lens: 'none', weighs: 'que pasa lo que permite la zona' }, height: { name: 'Alturas', lens: 'height', weighs: 'su altura frente a los demás' },
};
const LEVEL: Record<NonNullable<Health['level']>, string> = { fits: 'Encaja bien', partly: 'Encaja a medias', heavy: 'Pesa en su entorno' };
/** Why each reading is what it is: the numbers of this building first, then the rule that turns them into a score. */
function reasons(h: Health, p: Proposal, e: Effect, beside: Beside, rule: Rule): Record<Reading, [string, string]> {
  const none = 'Por eso no cuenta en el resultado.', { n, lost } = e.next, mine = floorsText(p.floors);
  return {
    neighbours: n ? [`${lost ? num(lost) : 'Ninguno'} de sus ${num(n)} vecinos a 100 m ${lost > 1 ? 'perderían' : 'perdería'} 1 h de sol o más.`, 'El puntaje es el porcentaje que no la pierde.'] : ['No hay vecinos a 100 m.', none],
    open: e.open === null ? ['No hay suelo libre con sol a 100 m.', none] : [`Las calles y el suelo libre a 100 m conservarían ${h.scores.open} % del sol que reciben hoy.`, 'Ese porcentaje es el puntaje, con cielo despejado el 21 de marzo.'],
    traffic: h.scores.traffic === null ? ['No calculamos viviendas en esta zona, y sin ellas no estimamos viajes.', none] : [`${num(h.homes)} ${h.homes === 1 ? 'vivienda sumaría' : 'viviendas sumarían'} hasta ${num(h.trips)} viajes en auto en la hora punta.`, `Sin viajes son 100 puntos; con ${TRIPS_MAX} o más, 0. Es una referencia de Estados Unidos: no encontramos una para Lima.`],
    rule: h.scores.rule === null ? ['La zona no fija un número de pisos.', none] : [`La zona permite ${floorsText(rule!.tb!)} en un lote común. El tuyo tiene ${mine}.`, 'Si cabe, son 100 puntos. Si no, son los pisos permitidos entre los tuyos.'],
    height: h.scores.height === null ? ['Nadie ha contado los pisos de sus vecinos.', none] : [`Sus vecinos a 100 m tienen ${one(beside.floors)} pisos en promedio. El tuyo tiene ${mine}.`, 'Si no los supera, son 100 puntos. Si no, es el promedio entre los tuyos.'],
  };
}
/** All the readings at once: the shape shrinks where the building weighs on its surroundings. */
function HealthView({ h, why, onOpen }: { h: Health; why: Record<Reading, [string, string]>; onOpen: (l: Lens) => void }) {
  return <>
    <Headline value={h.level ? LEVEL[h.level] : 'Sin datos'}>{!h.weakest ? 'No podemos medir este lugar' : h.level === 'fits' ? 'en todo lo que podemos medir' : `Lo que más pesa: ${READING[h.weakest].weighs}`}</Headline>
    <Radar label="Qué tan bien encaja tu edificio, de 0 a 100" weakest={h.level === 'fits' ? undefined : h.weakest ?? undefined} spokes={(Object.keys(READING) as Reading[]).map((k) => ({ id: k, name: READING[k].name, value: h.scores[k], why: <><p>{why[k][0]}</p><p>{why[k][1]}</p><button onClick={() => onOpen(READING[k].lens)}>Verlo en el modelo</button></> }))} />
  </>;
}

export function TryPanel({ whole, onOpen, lens, p, effect, beside, route, rule, stale, editing, onFloors, onSettle, onEdit, onAgain, onClose }: { /** every reading at once, or one lens */ whole: boolean; onOpen: (l: Lens) => void; lens: Lens; p: Proposal; effect: Effect | null; beside: Beside; route: Route | null; rule: Rule; stale: boolean; /** its corners are showing */ editing: boolean; onFloors: (n: number) => void; onSettle: () => void; onEdit: () => void; onAgain: () => void; onClose: () => void }) {
  const a = answer(lens, p, rule, effect, beside, route), most = Math.max(rule?.tb ?? 0, rule?.tm ?? 0), over = !!most && p.floors > most, h = whole && effect ? healthOf(p, effect, beside, rule) : null;
  return <>
    <div className="top"><h2>Tu edificio</h2><button className="round" aria-label="Quitar tu edificio" onClick={onClose}><CloseIcon /></button></div>
    {whole && effect && h ? <div><HealthView h={h} why={reasons(h, p, effect, beside, rule)} onOpen={onOpen} /></div> : <div data-stale={stale && lens === 'sun'}><Headline value={a.value}>{a.says}</Headline>{a.more && <p>{a.more}</p>}</div>}
    <div className="side">
      <Elevation allowed={rule?.tb} most={rule?.tm} value={p.floors} onChange={onFloors} onSettle={onSettle} />
      <div className="verdict" data-over={over}><strong>{floorsText(p.floors)}</strong>
        <p>{over ? `Pasa el máximo de la zona: ${most}` : rule?.tb ? (p.floors <= rule.tb ? 'Cabe en la zona' : 'Cabe solo en algunos lotes') : 'Sin límite fijo'}</p>
        <p>{num(footprintArea(p))} m² de terreno</p>{!!effect?.replaced.size && <p>Reemplaza {effect.replaced.size} {effect.replaced.size === 1 ? 'edificio' : 'edificios'}</p>}</div>
    </div>
    {editing && <p>Arrastra una esquina para cambiar la forma, o el edificio para moverlo.</p>}
    <div className="more">{!editing && <button onClick={onEdit}><PlanIcon />Cambiar la forma</button>}<button onClick={onAgain}><DrawIcon />Dibujar otro</button></div>
    {whole && <details><summary>Cómo se decide el resultado</summary><p>Cada lectura va de 0 a 100 y más lleno es mejor. No las promediamos: manda la más baja, para que una buena no tape a una mala. Desde {FITS} encaja bien; desde {PARTLY}, a medias. Son marcas nuestras, no una evaluación oficial. Toca la i de cada lectura para ver sus números.</p></details>}
  </>;
}
