// One building at a time: one that stands today, or one that the reader draws and what it does to its surroundings.
import { footprintArea, type Beside, type Effect, type Proposal } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { homesAdded, homesIn, TRIPS, type Route } from '../city/flow.ts';
import { FITS, healthOf, PARTLY, TRIPS_MAX, type Health, type Reading } from '../city/health.ts';
import { familyOf } from '../city/looks.ts';
import { shortName } from '../city/names.ts';
import type { Lens } from '../city/scene/scene.ts';
import { How, type Building } from '../city/types.ts';
import { Headline, Stats } from './ui/controls.tsx';
import { Elevation } from './ui/Elevation.tsx';
import { CloseIcon, DrawIcon, PlanIcon } from './ui/icons.tsx';
import { Radar } from './ui/Radar.tsx';
import { floorsText, num, one, zoneText, type Rule } from './words.ts';

const KNOWN: Record<How, string> = { [How.counted]: 'contados en la calle', [How.estimated]: 'estimados por satélite', [How.unknown]: 'supuestos: nadie los ha contado' };

/** One building or one spot. Today it says what stands there and what the rule is; with the bar moved, what would fit. */
export function PlacePanel({ b, rule, allowed, onTry, onClose }: { b: Building | null; rule: Rule; allowed: boolean; onTry: () => void; onClose: () => void }) {
  const now = b ? floorsOf(b.h) : 0, may = (b ? b.floorsAllowed : rule?.tb) ?? 0, more = b ? floorsOf(b.allowed) - now : 0, homes = b && allowed ? Math.round(homesAdded(b)) : 0;
  const rows: [string, React.ReactNode][] = [];
  if (b) rows.push(['Hoy', <>{floorsText(now)}<small>{KNOWN[b.how]}</small></>]);
  if (may) rows.push(['Permitido', <>{floorsText(may)}{rule?.tm && rule.tm > may && <small>hasta {rule.tm} en algunos lotes</small>}</>]);
  if (homes) rows.push(['Cabrían', `${num(homes)} ${homes === 1 ? 'vivienda' : 'viviendas'} más`]);
  if (b?.sun) rows.push(['Sol en sus paredes', <>{one(b.sun.now)} h{allowed && <small>{one(b.sun.then)} h si todo creciera</small>}</>]);
  return <>
    <div className="top"><h2>{b ? 'Este edificio' : 'Este lugar'}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    {!b ? <Headline value={rule?.tb ? floorsText(rule.tb) : 'Sin edificio'}>{rule?.tb ? 'permite la zona en un lote común' : 'La zona no fija un número de pisos'}</Headline>
      : more > 0 && allowed ? <Headline value={`+${more}`}>{more === 1 ? 'piso más podría tener' : 'pisos más podría tener'}</Headline>
      : <Headline value={floorsText(now)}>{more > 0 ? `tiene hoy, y la zona permite ${may}` : !may ? 'y la zona no fija un número de pisos' : now > may ? `más de los ${may} que la zona permite hoy en un lote común` : now === may ? 'y ya llegó a lo que permite la zona' : 'y ocupa muy poco terreno para crecer'}</Headline>}
    <div className="side"><Elevation now={now} allowed={may || undefined} most={rule?.tm} /><Stats rows={rows} /></div>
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
