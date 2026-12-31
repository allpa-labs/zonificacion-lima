// One building at a time: one that stands today, or one that the reader draws and what it does to its surroundings.
import { footprintArea, type Beside, type Effect, type Proposal, type Shade } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { carsOf, everyMinutes, homesAdded, homesIn, type Route } from '../city/flow.ts';
import { FITS, healthOf, PARTLY, TRIPS_MAX, type Health, type Reading } from '../city/health.ts';
import { familyOf, type Look } from '../city/looks.ts';
import { shortName } from '../city/names.ts';
import type { Lens } from '../city/scene/scene.ts';
import { How, type Building } from '../city/types.ts';
import type { Versus } from '../city/rule.ts';
import { ruleKey } from './summary.ts';
import { Actions, Compare, Key, Headline, Ranking, Stats, type Pointing } from './ui/controls.tsx';
import { Elevation } from './ui/Elevation.tsx';
import { CloseIcon, CountIcon, DrawIcon, LinkIcon, NextDoorIcon, PaperIcon, PlanIcon, RuleIcon, SheetIcon } from './ui/icons.tsx';
import { Radar } from './ui/Radar.tsx';
import { floorsText, hoursText, list, nextText, num, one, zoneText, type Rule } from './words.ts';

const between = (homes: number) => { const [a, b] = carsOf(homes); return b ? `${num(a)} a ${num(b)}` : '0'; };
const KNOWN: Record<How, string> = { [How.counted]: 'contados en la calle', [How.estimated]: 'estimados por satélite, 2023', [How.unknown]: 'supuestos: nadie los ha contado' };

/** One building or one spot. Today it says what stands there and what the rule is; with the bar moved, what would fit and which neighbours could take its sun. */
export function PlacePanel({ b, rule, allowed, shades, point, onTry, onRule, onNext, onCount, papers, onClose }: { b: Building | null; rule: Rule; allowed: boolean; /** neighbours that would take its sun; null while they are worked out */ shades: Shade[] | null; point: Pointing; onTry: () => void; onRule: () => void; /** show what may grow around it */ onNext: () => void; onCount: () => void; /** the live map on this same point, with what to ask for before buying */ papers: string; onClose: () => void }) {
  const now = b ? floorsOf(b.h) : 0, may = (b ? b.floorsAllowed : rule?.tb) ?? 0, more = b ? floorsOf(b.allowed) - now : 0, homes = b && allowed ? Math.round(homesAdded(b)) : 0, counted = b?.how === How.counted;
  const rows: [string, React.ReactNode][] = [];
  if (b) rows.push(['Hoy', <>{b.how === How.estimated && 'Unos '}{floorsText(now)}<small>{b.mine ? 'contados por ti' : KNOWN[b.how]}</small></>]);
  if (may) rows.push(['Permitido', <>{floorsText(may)}{rule?.tm && rule.tm > may && <small>hasta {rule.tm} en algunos lotes</small>}</>]);
  if (homes) rows.push(['Cabrían', `${num(homes)} ${homes === 1 ? 'vivienda' : 'viviendas'} más`]);
  if (b?.sun) rows.push(['Sol en sus paredes', <>{one(b.sun.now)} h{allowed && <small>{one(b.sun.then)} h si todo creciera</small>}</>]);
  return <>
    <div className="top"><h2>{b ? 'Este edificio' : 'Este lugar'}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    {!b ? <Headline value={rule?.tb ? floorsText(rule.tb) : 'Sin edificio'}>{rule?.tb ? 'permite la zona en un lote común' : 'La zona no fija un número de pisos'}</Headline>
      : more > 0 && allowed ? <Headline value={`+${more}`}>{more === 1 ? 'piso más podría tener' : 'pisos más podría tener'}</Headline>
      : <Headline value={`${counted ? '' : 'Unos '}${floorsText(now)}`}>{more > 0 ? `tiene hoy, y la zona permite ${may}` : !may ? 'y la zona no fija un número de pisos' : !counted ? `La zona permite ${may} en un lote común` : now > may ? `más de los ${may} que la zona permite hoy en un lote común` : now === may ? 'y ya llegó a lo que permite la zona' : 'y ocupa muy poco terreno para crecer'}</Headline>}
    {(b || may > 0) && <div className="side"><Elevation now={now} allowed={may || undefined} most={rule?.tm} /><Stats rows={rows} /></div>}
    <p>{zoneText(rule)}{b?.first ? '. El satélite ve algo alto aquí y suele quedarse corto: falta contarlo' : ''}</p>
    {b && allowed && <section><h2>Vecinos que más sol le quitarían</h2>{!shades ? <p>Midiendo…</p> : shades.length ? <><Ranking {...point} rows={shades.map((s, i) => ({ id: String(i), name: nextText(s), value: s.lost, text: `−${hoursText(s.lost)}`, onClick: () => {} }))} /><p>Cada uno por separado, si creciera hasta lo permitido. Es su peor pared, el 21 de marzo.</p></> : <p>Ninguno a 90 m le quitaría 1 h de sol si creciera solo.</p>}</section>}
    <Actions items={[!!b && !allowed && { name: 'Qué puede pasar al lado', icon: NextDoorIcon, onClick: onNext }, !!rule && { name: 'Probar otra regla en la manzana', icon: RuleIcon, onClick: onRule }, { name: b ? 'Probar otro edificio aquí' : 'Dibujar un edificio aquí', icon: DrawIcon, onClick: onTry },
      !!b?.osm && (!counted || !!b.mine) && { name: b.mine ? 'Volver a contar sus pisos' : 'Contar sus pisos', icon: CountIcon, onClick: onCount }, !!rule && { name: 'Qué pedir antes de comprar', icon: PaperIcon, href: papers }]} />
  </>;
}

/** Another rule tried on one block or several: today's rule and the new one, side by side. */
export function RulePanel({ look, p, v, stale, blocks, onFloors, onSettle, onSheet, onLink, onClose }: { look: Look; p: Proposal; v: Versus; stale: boolean; blocks: number; onFloors: (n: number) => void; onSettle: () => void; onSheet: () => void; onLink: () => void; onClose: () => void }) {
  const { today: a, changed: b } = v, d = b.homes - a.homes, known = a.homes > 0 || b.homes > 0, floors = a.floors === null ? null : p.floors - a.floors;
  return <>
    <div className="top"><h2>{blocks === 1 ? 'Otra regla en esta manzana' : `Otra regla en ${blocks} manzanas`}</h2><button className="round" aria-label="Quitar la regla de prueba" onClick={onClose}><CloseIcon /></button></div>
    <div data-stale={stale}>{known ? <Headline value={d ? `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${Math.abs(d) === 1 ? 'vivienda' : 'viviendas'}` : 'Lo mismo'}>{d ? 'frente a la regla de hoy' : 'que con la regla de hoy'}</Headline> : <Headline value={floorsText(p.floors)}>en cada edificio de la manzana</Headline>}</div>
    <div className="side added"><Elevation allowed={a.floors ?? undefined} value={p.floors} onChange={onFloors} onSettle={onSettle} label="Pisos de la nueva regla" />
      <div className="verdict"><strong>{floorsText(p.floors)}</strong><p>{floors === null ? 'Hoy la zona no fija un número de pisos' : floors ? `${Math.abs(floors)} ${floors > 0 ? 'más' : 'menos'} que hoy` : 'Lo que permite hoy'}</p><p>{b.grow ? `${num(b.grow)} ${b.grow === 1 ? 'edificio podría' : 'edificios podrían'} crecer` : 'Ningún edificio podría crecer'}</p></div></div>
    <div data-stale={stale}><Compare heads={['Hoy', 'Nueva']} rows={[['Pisos permitidos', a.floors === null ? 'Sin fijar' : num(a.floors), num(p.floors)], ...(known ? [['Viviendas nuevas', num(a.homes), num(b.homes)], ['Autos más en una hora punta', between(a.homes), between(b.homes)]] as [string, string, string][] : []), ['Vecinos con 1 h menos de sol', num(a.dark), num(b.dark)]]} /></div>
    <Key items={ruleKey(look)} />
    <p>Toca otra manzana para sumarla, o una elegida para quitarla.</p>
    <Actions items={[{ name: 'Resumen de una página', icon: SheetIcon, onClick: onSheet }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
    <details><summary>Cómo se calcula</summary><p>«Hoy» supone que todo se construye hasta la regla vigente, y «Nueva», hasta la que pruebas. Los edificios más altos se quedan como están. Una vivienda ocupa 70 m² y se vende el 80 % de lo construido. Los autos van de una cifra de Lima centro (JICA, 2012) a una de Estados Unidos (ITE), que usamos como techo. El sol, con cielo despejado el 21 de marzo.</p></details>
  </>;
}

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
    const homes = Math.round(homesIn(footprintArea(p), p.floors, rule?.z)), by = route?.streets.map(shortName).slice(0, 3) ?? [], to = route?.avenue ? shortName(route.avenue) : 'la avenida', cars = carsOf(homes), every = everyMinutes(homes);
    if (!homes) { const f = rule && familyOf(rule.z); return { value: 'Sin cálculo', says: !f ? 'No tenemos la zonificación de este lugar' : f === 'other' ? 'La zona tiene su propio reglamento de vivienda' : 'La zona no es para vivienda', more: 'Solo calculamos los viajes de viviendas.' }; }
    return { value: num(homes), says: `${homes === 1 ? 'vivienda cabría' : 'viviendas cabrían'} ${p.block ? 'en total' : p.parts ? 'en estos volúmenes' : 'en tu edificio'}`, more: `${route ? (route.metres > 1 && by.length ? `Saldrían por ${list(by)} hasta ${to}, a ${num(route.metres)} m.` : `Saldrían directo a ${to}.`) : 'No encontramos su salida a una avenida.'}${cars[1] ? ` En la hora punta serían entre ${num(cars[0])} y ${num(cars[1])} viajes en auto${every ? `, uno cada ${every[0]} a ${every[1]} minutos` : ''}.` : ''}` };
  }
  if (p.block) { const d = rule?.tb ? p.floors - rule.tb : 0; return { value: floorsText(p.floors), says: !rule?.tb ? 'Hoy la zona no fija un número de pisos' : d ? `${Math.abs(d)} ${d > 0 ? 'más' : 'menos'} de lo que permite hoy` : 'Lo que ya permite hoy' }; }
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
    traffic: h.scores.traffic === null ? ['No calculamos viviendas en esta zona, y sin ellas no estimamos viajes.', none] : [`${num(h.homes)} ${h.homes === 1 ? 'vivienda sumaría' : 'viviendas sumarían'} entre ${num(carsOf(h.homes)[0])} y ${num(carsOf(h.homes)[1])} viajes en auto en la hora punta.`, `Es la lectura menos segura. Sin viajes son 100 puntos; con ${TRIPS_MAX} o más, 0: una referencia de Estados Unidos, porque no encontramos una para Lima, donde desde junio de 2026 ya no se puede exigir un estudio vial a los multifamiliares (Indecopi).`],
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

export function TryPanel({ said, onSheet, onLink, whole, onOpen, lens, p, effect, beside, route, rule, stale, editing, onFloors, onSettle, onEdit, onAgain, onClose }: { /** what an example stands for, when it is not the reader's own */ said?: string; onSheet: () => void; onLink: () => void; /** every reading at once, or one lens */ whole: boolean; onOpen: (l: Lens) => void; lens: Lens; p: Proposal; effect: Effect | null; beside: Beside; route: Route | null; rule: Rule; stale: boolean; /** its corners are showing */ editing: boolean; onFloors: (n: number) => void; onSettle: () => void; onEdit: () => void; onAgain: () => void; onClose: () => void }) {
  const a = answer(lens, p, rule, effect, beside, route), most = Math.max(rule?.tb ?? 0, rule?.tm ?? 0), over = !p.block && !!most && p.floors > most, h = whole && effect ? healthOf(p, effect, beside, rule) : null, title = p.block ? 'Otra regla en la manzana' : p.parts ? 'Un ejemplo' : 'Tu edificio';
  return <>
    <div className="top"><h2>{title}</h2><button className="round" aria-label={`Quitar: ${title.toLowerCase()}`} onClick={onClose}><CloseIcon /></button></div>
    {whole && effect && h ? <div><HealthView h={h} why={reasons(h, p, effect, beside, rule)} onOpen={onOpen} /></div> : <div data-stale={stale && lens === 'sun'}><Headline value={a.value}>{a.says}</Headline>{a.more && <p>{a.more}</p>}</div>}
    {said && <p>{said}</p>}
    <div className="side">
      <Elevation allowed={rule?.tb} most={rule?.tm} value={p.floors} onChange={onFloors} onSettle={onSettle} />
      <div className="verdict" data-over={over}><strong>{floorsText(p.floors)}</strong>
        <p>{p.block ? rule?.tb ? `Hoy la regla es ${rule.tb}` : 'Hoy no hay un número fijo' : over ? `Pasa el máximo de la zona: ${most}` : rule?.tb ? (p.floors <= rule.tb ? 'Cabe en la zona' : 'Cabe solo en algunos lotes') : 'Sin límite fijo'}</p>
        <p>{num(footprintArea(p))} m² de terreno</p>{!p.block && !!effect?.replaced.size && <p>Reemplaza {effect.replaced.size} {effect.replaced.size === 1 ? 'edificio' : 'edificios'}</p>}</div>
    </div>
    {editing && <p>Arrastra una esquina para cambiar la forma, o el edificio para moverlo.</p>}
    <Actions items={[!editing && !p.block && !p.parts && { name: 'Cambiar la forma', icon: PlanIcon, onClick: onEdit }, !p.block && { name: p.parts ? 'Dibujar el tuyo' : 'Dibujar otro', icon: DrawIcon, onClick: onAgain }, { name: 'Resumen de una página', icon: SheetIcon, onClick: onSheet }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
    {whole && <details><summary>Cómo se decide el resultado</summary><p>Cada lectura va de 0 a 100 y más lleno es mejor. No las promediamos: manda la más baja, para que una buena no tape a una mala. Desde {FITS} encaja bien; desde {PARTLY}, a medias. Son marcas nuestras, no una evaluación oficial. Toca la i de cada lectura para ver sus números.</p></details>}
  </>;
}
