// One building at a time: one that stands today, or one that the reader draws and what it does to its surroundings.
import { footprintArea, type Beside, type Effect, type Proposal, type Shade } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { carsOf, everyMinutes, homesAdded, homesIn, homesToday, type Route } from '../city/flow.ts';
import { healthOf, TRIPS_MAX, type Health, type Reading } from '../city/health.ts';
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
import { quiet, type Books, type Judgement, type Law } from './law.ts';
import { Ground, LimitNotes, LotTool, rangeText, rangeWhy, WhoDecides } from './LawViews.tsx';
import { changeName, type Change } from './changes.ts';
import { floorsText, hoursText, list, nextText, num, one, zoneText, type Rule } from './words.ts';

const between = (homes: number) => { const [a, b] = carsOf(homes); return b ? `${num(a)} a ${num(b)}` : '0'; };
const KNOWN: Record<How, string> = { [How.counted]: 'según OpenStreetMap', [How.estimated]: 'estimados por satélite, 2023', [How.unknown]: 'supuestos: nadie los ha contado' };

/** One building or one spot. Today it says what stands there and what the rule is; with the bar moved, what would fit and which neighbours could take its sun.
 *  The zone's own number comes with the tile. The full rule arrives a moment later and replaces it. */
/** Land that an ordinance changed: the figure above can be the one from before. */
function Changed({ c }: { c: Change }) {
  return <p className="unsure"><b>La Ordenanza {c.num} cambió esta zona en {c.year}.</b> {c.from ? `${changeName(c)}.` : 'No hemos podido leer qué altura fija: la cifra de aquí puede ser la anterior.'} <a href={`./modelo.html?cambio=${c.id}`}>Ver el cambio</a></p>;
}
const Unread = ({ onRetry }: { onRetry: () => void }) => <p className="unsure"><b>No se pudo cargar la norma completa.</b> <button className="again" onClick={onRetry}>Reintentar</button></p>;

export function PlacePanel({ changed, failed, b, rule, law, books, street, district, season = '21 de marzo', allowed, shades, point, onTry, onRule, onNext, onCount, papers, onClose }: { /** a published change on this land */ changed?: Change | null; /** the full rule did not arrive: asks again */ failed?: (() => void) | null; b: Building | null; rule: Rule; /** null while it loads or when it could not be loaded */ law?: Law | null; books?: Books | null; street?: string | null; district?: string; season?: string; allowed: boolean; /** neighbours that would take its sun; null while they are worked out */ shades: Shade[] | null; point: Pointing; onTry: () => void; onRule: () => void; /** show what may grow around it */ onNext: () => void; onCount: () => void; /** the live map on this same point, with what to ask for before buying */ papers: string; onClose: () => void }) {
  const now = b ? floorsOf(b.h) : 0, tile = (b ? b.floorsAllowed : rule?.tb) ?? 0, may = law?.hi ?? tile, guess = law ? law.guessed || !!law.loose : !!(b?.guessed || rule?.e), more = b ? floorsOf(b.allowed) - now : 0, homes = b && allowed ? Math.round(homesAdded(b)) : 0, counted = b?.how === How.counted, none = quiet(rule, { street: b ? null : street, district });
  const range = law?.lo != null ? rangeText(law).toLowerCase() : floorsText(may), permits = `${guess ? 'estimamos que la zona permite' : 'la zona permite'} ${range}`, most = Math.max(law?.top ?? 0, law?.upTo ?? 0, law?.doubt?.[1] ?? 0, may);
  const rows: [string, React.ReactNode][] = [];
  if (b) rows.push(['Hoy', <>{b.how === How.estimated && 'Unos '}{floorsText(now)}<small>{b.mine ? 'contados por ti' : KNOWN[b.how]}</small></>]);
  if (may) rows.push([guess ? 'Permitido, estimado' : 'Permitido', <>{law?.lo != null ? rangeText(law) : floorsText(may)}{law?.lo != null ? <small>{rangeWhy(law)}</small> : rule?.tm && rule.tm > may && <small>hasta {rule.tm} en algunos lotes</small>}{law?.route && <small>hasta {law.top} {law.route}</small>}</>]);
  if (homes) rows.push(['Cabrían', `${num(homes)} ${homes === 1 ? 'vivienda' : 'viviendas'} más`]);
  if (b?.sun) rows.push(['Sol promedio en sus paredes, 21 mar', <>{one(b.sun.now)} h<small>{allowed ? `${one(b.sun.then)} h si todo creciera` : 'sin nubes'}</small></>]);
  const small = !!b && b.fits !== undefined && tile > 0 && b.fits < tile && now < tile;
  return <>
    <div className="top"><h2>{b ? 'Este edificio' : 'Este lugar'}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    {!b ? may ? <Headline value={law?.lo != null ? rangeText(law) : floorsText(may)}>{guess ? 'permitiría la zona, según nuestro estimado' : law?.lo != null && rangeWhy(law) ? `permite la zona, ${rangeWhy(law)}` : 'permite la zona'}</Headline> : <Headline value={none.value}>{none.says}</Headline>
      : more > 0 && allowed ? <Headline value={`+${more}`}>{more === 1 ? 'piso más podría tener' : 'pisos más podría tener'}{small ? ' en el lote que parece ocupar' : ''}</Headline>
      : <Headline value={`${counted ? '' : 'Unos '}${floorsText(now)}`}>{!may ? `tiene hoy. ${none.says}` : now > most ? `tiene hoy, más de lo que muestran las normas de ahora. Pudo aprobarse con otras reglas` : `tiene hoy, y ${permits}`}</Headline>}
    {(b || may > 0) && <div className="side"><Elevation now={b ? now : undefined} allowed={(law?.doubt?.[0] ?? may) || undefined} most={most > may || law?.doubt ? most : undefined} /><Stats rows={rows} /></div>}
    <p>{zoneText(rule)}{b?.first ? '. El satélite ve algo alto aquí y suele quedarse corto: falta contarlo' : ''}</p>
    {changed && <Changed c={changed} />}{law?.loose && <p className="unsure"><b>Es una aproximación.</b> {law.why}.</p>}{law && <LimitNotes l={law} />}{failed && <Unread onRetry={failed} />}
    {small && <p>Su lote parece chico: solo llegaría a {tile} si se junta con otro.</p>}
    {b && allowed && <section><h2>Vecinos que más sol le quitarían a su peor pared</h2>{!shades ? <p>Midiendo…</p> : shades.length ? <><Ranking {...point} rows={shades.map((s, i) => ({ id: String(i), name: nextText(s), value: s.lost, text: `−${hoursText(s.lost)}`, onClick: () => {} }))} /><p>Cada uno por separado, si creciera hasta lo permitido. El {season}, sin nubes. La peor pared pierde mucho más que el promedio.</p></> : <p>Ninguno a 90 m le quitaría 1 h de sol si creciera solo.</p>}</section>}
    <Actions items={[!!b && !allowed && { name: 'Qué puede pasar al lado', icon: NextDoorIcon, onClick: onNext }, !!rule && !!tile && { name: 'Probar otra regla en la manzana', icon: RuleIcon, onClick: onRule }, { name: b ? 'Probar otro edificio aquí' : 'Dibujar un edificio aquí', icon: DrawIcon, onClick: onTry },
      !!b?.osm && (!counted || !!b.mine) && { name: b.mine ? 'Volver a contar sus pisos' : 'Contar sus pisos', icon: CountIcon, onClick: onCount }, !!rule && { name: 'Qué papeles pedir', icon: PaperIcon, href: papers }]} />
    {law && books && law.lo != null && !law.doubt && <LotTool books={books} l={law} />}
    {law && <WhoDecides l={law} />}{law && <Ground l={law} />}
  </>;
}

/** Another rule tried on one block or several: today's rule and the new one, side by side. */
export function RulePanel({ day = '21 de marzo', look, p, v, stale, blocks, onFloors, onSettle, onSheet, onLink, onClose }: { /** the day the sun is measured */ day?: string; look: Look; p: Proposal; v: Versus; stale: boolean; blocks: number; onFloors: (n: number) => void; onSettle: () => void; onSheet: () => void; onLink: () => void; onClose: () => void }) {
  const { today: a, changed: b } = v, d = b.homes - a.homes, known = a.homes > 0 || b.homes > 0, floors = a.floors === null ? null : p.floors - a.floors;
  return <>
    <div className="top"><h2>{blocks === 1 ? 'Otra regla en esta manzana' : `Otra regla en ${blocks} manzanas`}</h2><button className="round" aria-label="Quitar la regla de prueba" onClick={onClose}><CloseIcon /></button></div>
    <div data-stale={stale}>{known ? <Headline value={d ? `${d > 0 ? '+' : '−'}${num(Math.abs(d))} ${Math.abs(d) === 1 ? 'vivienda' : 'viviendas'}` : 'Lo mismo'}>{d ? 'frente a la regla de hoy' : 'que con la regla de hoy'}</Headline> : <Headline value={floorsText(p.floors)}>en cada edificio de la manzana</Headline>}</div>
    <div className="side added"><Elevation allowed={a.floors ?? undefined} value={p.floors} onChange={onFloors} onSettle={onSettle} label="Pisos de la nueva regla" />
      <div className="verdict"><strong>{floorsText(p.floors)}</strong><p>{floors === null ? 'No tenemos el número de hoy' : floors ? `${Math.abs(floors)} ${floors > 0 ? 'más' : 'menos'} que la regla de hoy` : 'La misma regla de hoy'}</p><p>{b.grow ? `${num(b.grow)} ${b.grow === 1 ? 'edificio podría' : 'edificios podrían'} crecer` : 'Ningún edificio podría crecer'}</p></div></div>
    <div data-stale={stale}><Compare heads={['Regla de hoy', 'Nueva regla']} rows={[['Pisos permitidos', a.floors === null ? 'Sin dato' : num(a.floors), num(p.floors)], ...(known ? [['Viviendas nuevas', num(a.homes), num(b.homes)], ['Autos más en una hora punta', between(a.homes), between(b.homes)]] as [string, string, string][] : []), ['Vecinos con 1 h menos de sol', num(a.dark), num(b.dark)]]} /></div>
    <Key items={ruleKey(look)} />
    <p>Compara dos futuros: todo construido con cada regla. Hoy en {blocks === 1 ? 'esta manzana' : 'estas manzanas'} hay unas {num(p.block!.reduce((n, k) => n + homesToday(k), 0))} viviendas.{p.block!.some((k) => k.guessed) ? ' La regla de hoy aquí es nuestro estimado.' : ''}</p>
    <p>Toca otra manzana para sumarla, o una elegida para quitarla.</p>
    <Actions items={[{ name: 'Resumen de una página', icon: SheetIcon, onClick: onSheet }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
    <details><summary>Cómo se calcula</summary><p>«Regla de hoy» supone que cada lote se construye hasta la regla vigente para su tamaño, y «Nueva regla», hasta la que pruebas en todos. Los edificios más altos se quedan como están. Una vivienda ocupa 70 m² y se vende el 80 % de lo construido. Los autos van de una cifra de Lima centro (JICA, 2012) a una de Estados Unidos (ITE), que usamos como techo. El sol, con cielo despejado el {day}.</p></details>
  </>;
}

/** The same proposal under each lens: one answer about what it does around it. */
function answer(lens: Lens, p: Proposal, rule: Rule, j: Judgement | null, effect: Effect | null, beside: Beside, route: Route | null, day: string): { value: string; says: string; more?: string } {
  if (lens === 'sun') {
    const n = effect?.lost.size ?? 0;
    return n ? { value: num(n), says: `${n === 1 ? 'vecino perdería' : 'vecinos perderían'} 1 h de sol o más`, more: `El más lejano está a ${num(effect!.reach)} m. Medido el ${day}, sin nubes.` } : { value: 'Ninguno', says: 'de sus vecinos perdería 1 h de sol' };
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
  if (p.block) { const d = rule?.tb ? p.floors - rule.tb : 0; return { value: floorsText(p.floors), says: !rule?.tb ? 'No tenemos el número de la regla de hoy' : d ? `${Math.abs(d)} ${d > 0 ? 'más' : 'menos'} que la regla de hoy` : 'Lo mismo que la regla de hoy' }; }
  if (p.parts) return { value: floorsText(p.floors), says: 'es lo que muestra el ejemplo. No hemos leído la altura de la ordenanza' };
  return j ? { value: FIT[j.fit], says: j.says } : rule?.tb ? { value: floorsText(rule.tb), says: 'marca la zona para un lote típico' } : quiet(rule);
}
/** The rule comes first, in words and never as a score out of a hundred. */
const FIT: Record<Judgement['fit'], string> = { fits: 'Cabe en altura', guess: 'Cabría, según nuestro estimado', depends: 'Depende del lote', over: 'Supera la altura permitida' };

const READING: Record<Reading, { name: string; lens: Lens; /** said when this is the one that weighs most */ weighs: string }> = {
  neighbours: { name: 'Vecinos', lens: 'sun', weighs: 'el sol que quita a sus vecinos' }, open: { name: 'Calle', lens: 'sun', weighs: 'la sombra sobre la calle' }, traffic: { name: 'Tránsito', lens: 'streets', weighs: 'los autos que sumaría' },
  rule: { name: 'Norma', lens: 'none', weighs: 'que no cabe en cualquier lote' }, height: { name: 'Alturas', lens: 'height', weighs: 'su altura frente a los demás' },
};
const LEVEL: Record<NonNullable<Health['level']>, string> = { fits: 'Encaja bien', partly: 'Encaja a medias', heavy: 'Pesa en su entorno' };
/** Why each reading is what it is: the numbers of this building first, then the rule that turns them into a score. */
function reasons(h: Health, p: Proposal, e: Effect, beside: Beside, rule: Rule, j: Judgement | null, day: string): Record<Reading, [string, string]> {
  const none = 'Por eso no cuenta en el resultado.', { n, lost } = e.next, mine = floorsText(p.floors);
  return {
    neighbours: n ? [`${lost ? num(lost) : 'Ninguno'} de sus ${num(n)} vecinos a 100 m ${lost > 1 ? 'perderían' : 'perdería'} 1 h de sol o más.`, 'El puntaje es el porcentaje que no la pierde.'] : ['No hay vecinos a 100 m.', none],
    open: e.open === null ? ['No hay suelo libre con sol a 100 m.', none] : [`Las calles y el suelo libre a 100 m conservarían ${h.scores.open} % del sol que reciben hoy.`, `Ese porcentaje es el puntaje, con cielo despejado el ${day}.`],
    traffic: h.scores.traffic === null ? ['No calculamos viviendas en esta zona, y sin ellas no estimamos viajes.', none] : [`${num(h.homes)} ${h.homes === 1 ? 'vivienda sumaría' : 'viviendas sumarían'} entre ${num(carsOf(h.homes)[0])} y ${num(carsOf(h.homes)[1])} viajes en auto en la hora punta.`, `Es la lectura menos segura. Sin viajes son 100 puntos; con ${TRIPS_MAX} o más, 0: una referencia de Estados Unidos, porque no encontramos una para Lima, donde desde junio de 2026 ya no se puede exigir un estudio vial a los multifamiliares (Indecopi).`],
    rule: !j ? [`${quiet(rule).value}. ${quiet(rule).says}.`, none] : [`${j.says}.`, 'Solo mira la altura: no revisa retiros ni estacionamientos. Si cabe son 100 puntos; si depende del lote o el límite es nuestro estimado, 60. Si la supera son 0, aunque sea por un piso.'],
    height: h.scores.height === null ? ['Nadie ha contado los pisos de sus vecinos.', none] : [`Sus vecinos a 100 m tienen ${one(beside.floors)} pisos en promedio. El tuyo tiene ${mine}.`, 'Si no los supera, son 100 puntos. Si no, es el promedio entre los tuyos.'],
  };
}
/** All the readings at once: the shape shrinks where the building weighs on its surroundings. */
function HealthView({ h, j, wait, why, onOpen }: { h: Health; j: Judgement | null; wait: string | null; why: Record<Reading, [string, string]>; onOpen: (l: Lens) => void }) {
  return <>
    <Headline value={j ? FIT[j.fit] : wait ?? (h.level ? LEVEL[h.level] : 'Sin datos')}>{j ? j.says : !h.weakest ? 'No podemos medir este lugar' : wait ? 'El veredicto necesita la regla de este lugar' : 'No tenemos la regla de aquí'}</Headline>
    {h.weakest && <p>{j?.fit === 'over' ? 'En lo demás, lo' : 'En su entorno, lo'} que más pesa: {READING[h.heaviest ?? h.weakest].weighs}.</p>}
    <Radar label="Qué tan bien encaja tu edificio, de 0 a 100" weakest={h.level === 'fits' ? undefined : h.weakest ?? undefined} spokes={(Object.keys(READING) as Reading[]).map((k) => ({ id: k, name: READING[k].name, value: h.scores[k], why: <><p>{why[k][0]}</p><p>{why[k][1]}</p><button onClick={() => onOpen(READING[k].lens)}>Verlo en el modelo</button></> }))} />
  </>;
}

export function TryPanel({ changed, failed, reading, day = '21 de marzo', said, onSheet, onLink, whole, onOpen, lens, p, effect, beside, route, rule, stale, editing, j, law, onFloors, onSettle, onEdit, onAgain, onClose }: { changed?: Change | null; failed?: (() => void) | null; /** the full rule is on its way: no verdict yet */ reading?: boolean; day?: string; /** the rule on this building */ j: Judgement | null; law: Law | null; /** what an example stands for, when it is not the reader's own */ said?: string; onSheet: () => void; onLink: () => void; /** every reading at once, or one lens */ whole: boolean; onOpen: (l: Lens) => void; lens: Lens; p: Proposal; effect: Effect | null; beside: Beside; route: Route | null; rule: Rule; stale: boolean; /** its corners are showing */ editing: boolean; onFloors: (n: number) => void; onSettle: () => void; onEdit: () => void; onAgain: () => void; onClose: () => void }) {
  const a = answer(lens, p, rule, j, effect, beside, route, day), most = Math.max(law?.top ?? 0, law?.upTo ?? 0, law?.doubt?.[1] ?? 0, law ? 0 : rule?.tm ?? 0), over = j?.fit === 'over', h = whole && effect ? healthOf(p, effect, beside, rule, j?.fit ?? null) : null, title = p.block ? 'Otra regla en la manzana' : p.parts ? 'Un ejemplo' : 'Tu edificio';
  return <>
    <div className="top"><h2>{title}</h2><button className="round" aria-label={`Quitar: ${title.toLowerCase()}`} onClick={onClose}><CloseIcon /></button></div>
    {whole && effect && h ? <div><HealthView h={h} j={j} wait={p.parts || p.block ? null : reading ? 'Leyendo la norma…' : failed ? 'No se pudo leer la norma' : null} why={reasons(h, p, effect, beside, rule, j, day)} onOpen={onOpen} /></div> : <div data-stale={stale && lens === 'sun'}><Headline value={a.value}>{a.says}</Headline>{a.more && <p>{a.more}</p>}</div>}
    {said && <p>{said}</p>}
    <div className="side">
      <Elevation allowed={law?.lo ?? rule?.tb} most={most || undefined} value={p.floors} onChange={onFloors} onSettle={onSettle} />
      <div className="verdict" data-over={over}><strong>{floorsText(p.floors)}</strong>
        <p>{p.block ? rule?.tb ? `Hoy la regla es ${rule.tb}` : 'No tenemos la regla de hoy' : p.parts ? 'Un ejemplo, no el proyecto' : j ? FIT[j.fit] : reading ? 'Leyendo la norma…' : failed ? '' : quiet(rule).value}</p>
        <p>{num(footprintArea(p))} m² de planta</p>{!!j && <p>Un lote de unos {num(j.lot)} m²</p>}{!p.block && !!effect?.replaced.size && <p>Reemplaza {effect.replaced.size} {effect.replaced.size === 1 ? 'edificio' : 'edificios'}</p>}</div>
    </div>
    {changed && !p.parts && <Changed c={changed} />}{law && !p.block && !p.parts && <LimitNotes l={law} />}{failed && !p.block && !p.parts && <Unread onRetry={failed} />}
    {editing && <p>Arrastra una esquina para cambiar la forma, o el edificio para moverlo.</p>}
    <Actions items={[!editing && !p.block && !p.parts && { name: 'Cambiar la forma', icon: PlanIcon, onClick: onEdit }, !p.block && { name: p.parts ? 'Dibujar el tuyo' : 'Dibujar otro', icon: DrawIcon, onClick: onAgain }, { name: 'Resumen de una página', icon: SheetIcon, onClick: onSheet }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
    {whole && <details><summary>Cómo se decide el resultado</summary><p>Cada lectura va de 0 a 100 y más lleno es mejor. No las promediamos: señalamos la más baja, para que una buena no tape a una mala. Es una guía nuestra, no una evaluación oficial. La norma va aparte y primero. El lote se calcula sumando a la planta el área libre que piden las normas. Toca la i de cada lectura para ver sus números.</p></details>}
  </>;
}
