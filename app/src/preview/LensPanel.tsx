// The four questions about a neighbourhood. Until the reader moves the bar towards what zoning allows, every answer
// describes today; only then does it say what would change.
import { useMemo } from 'react';
import type { Around } from '../city/around.ts';
import { carsOf, rough } from '../city/flow.ts';
import { CLASSES, classOf, lattice, threadOrder, threads } from '../city/figures.ts';
import type { Family, Look } from '../city/looks.ts';
import { shortName } from '../city/names.ts';
import type { Lens } from '../city/scene/scene.ts';
import type { Building } from '../city/types.ts';
import { Headline, Legend, Ranking, Split, type Pointing } from './ui/controls.tsx';
import type { Point } from './usePointing.ts';
import { FAMILY_NAME, num, one, tens } from './words.ts';

const CLASS_NAME = ['1–2', '3–5', '6–9', '10–15', '16+'];
/** Legend colours for the looks whose ground is plain. */
const LEGEND: Record<Family, string> = { low: '#d5da94', mid: '#b3c17f', high: '#8ea672', shops: '#e3c573', public: '#c0b8d2', open: '#6f8f61', other: '#d3d6cd' };
const svg = (html: string) => ({ __html: html });

interface Props {
  lens: Lens; /** the bar is past today */ allowed: boolean; look: Look; a: Around;
  /** pointed at, from here or from the model; and kept lit by a click */
  at: Point | null; kept: Point | null; onPoint: (p: Point | null) => void; onKeep: (p: Point) => void;
  onStreet: (x: number, y: number) => void;
}
export function LensPanel({ lens, at, kept, onPoint, onKeep, ...rest }: Props) {
  const row = (p: Point | null) => (p && 'row' in p ? p.row : null);
  const point: Pointing = { on: row(at), kept: row(kept), onPoint: (r) => onPoint(r === null ? null : { row: r }), onKeep: (r) => onKeep({ row: r }) };
  if (lens === 'sun') return <Sun {...rest} b={at && 'b' in at ? at.b : null} onPoint={onPoint} />;
  const View = lens === 'height' ? Heights : lens === 'streets' ? Streets : Zones;
  return <View {...rest} point={point} />;
}
type View = Pick<Props, 'allowed' | 'look' | 'a' | 'onStreet'> & { point: Pointing };

function Zones({ allowed, look, a, point }: View) {
  const sol = look.id === 'sol', items = a.families.map(([f, n]) => ({ id: f as string, name: FAMILY_NAME[f], colour: sol ? look.blocks[f] : LEGEND[f], value: num(n), share: n })), [most, n] = a.families.reduce((x, y) => (y[1] > x[1] ? y : x));
  return <>
    <h2>{allowed ? '¿Cuánto se podría construir?' : '¿Qué zonas hay aquí?'}</h2>
    {allowed ? <Headline value={`+${tens(a.homes)}`}>viviendas cabrían si todo creciera hasta lo permitido</Headline> : <Headline value={`${Math.round((100 * n) / a.n)} %`}>de los edificios está en zona de {FAMILY_NAME[most].toLowerCase()}</Headline>}
    <Split items={items} {...point} /><Legend items={items} {...point} />
    {allowed && (a.guessed > 0 || a.uncoded > 0) && <p className="unsure">{a.guessed > 0 && `En ${num(a.guessed)} de ${num(a.limited)} edificios el límite es nuestro estimado. `}{a.uncoded > 0 && `De ${num(a.uncoded)} no tenemos la regla y se quedan como están.`}</p>}
    <p>{allowed ? `Podrían crecer ${num(a.grow)} de ${num(a.n)} edificios, cada uno en el lote que parece ocupar. Es el máximo: puede tardar décadas o no pasar.` : `Hoy hay ${num(a.n)} edificios a 400 m.`} {sol ? 'El suelo lleva los colores de cada zona.' : 'Con el estilo Sol, el suelo lleva estos colores.'}</p>
  </>;
}

function Heights({ allowed, a, point }: View) {
  const share = CLASSES.map((_, i) => a.mix.filter((m) => classOf(allowed ? m.allowed : m.now) === i).length), kind = allowed ? 'allowed' : 'now', drawing = useMemo(() => svg(lattice(a.mix, kind)), [a, kind]);
  return <>
    <h2>{allowed ? '¿Qué tan alto podría ser?' : '¿Qué tan alto es el barrio?'}</h2>
    <Headline value={`${share[0] + share[1]} %`}>{allowed ? 'seguiría con 5 pisos o menos si todo creciera' : 'de los edificios tiene 5 pisos o menos'}</Headline>
    <div className="lattice" role="img" data-on={point.on ?? undefined} aria-label={CLASS_NAME.map((n, i) => `${n} pisos: ${share[i]} %`).join(', ')} dangerouslySetInnerHTML={drawing}
      onPointerMove={(e) => { if (e.pointerType === 'mouse') point.onPoint((e.target as Element).getAttribute('class')?.match(/^k(\d)$/)?.[1] ?? null); }} onPointerLeave={() => point.onPoint(null)} />
    <Legend inline {...point} items={CLASS_NAME.map((name, i) => ({ id: String(i), name, colour: CLASSES[i].c, value: `${share[i]} %` }))} />
    <p>Cada punto es 1 % de los {num(a.known)} edificios con altura contada o estimada. {allowed ? 'El halo es lo que podrían crecer.' : 'Más grande, más pisos.'}</p>
  </>;
}

function Sun({ allowed, look, a, b, onPoint }: Omit<View, 'point'> & { b: Building | null; onPoint: Props['onPoint'] }) {
  return <>
    <h2>{allowed ? '¿Quién perdería sol?' : '¿Cuánto sol recibe el barrio?'}</h2>
    {a.hours === null ? <p>Aquí todavía no medimos el sol.</p> : <>
      {allowed ? <Headline value={num(a.dark!)}>de {num(a.n)} edificios perderían 1 h de sol o más, el 21 de marzo, si todos construyeran al máximo</Headline> : <Headline value={`${one(a.hours)} h`}>de sol reciben las paredes el 21 de marzo, en promedio</Headline>}
      <Threads list={a.list} then={allowed} b={b} onPoint={onPoint} />
      {allowed && <ul className="legend inline pair"><li><i style={{ background: '#e2ab2f' }} />Hoy</li><li><i style={{ background: look.lost }} />Con lo permitido</li></ul>}
      <p>Cada {allowed ? 'hilo' : 'punto'} es un edificio, del más oscuro al más soleado, de 0 a 7 horas. Medido sin nubes y solo para el 21 de marzo: el día que elijas abajo cambia las sombras del modelo, no estas cifras. En el invierno de Lima llega mucho menos sol.</p></>}
  </>;
}
/** One thread per building. Pointing at a thread marks its building in the model, and the other way round. */
function Threads({ list, then, b, onPoint }: { list: Building[]; then: boolean; b: Building | null; onPoint: Props['onPoint'] }) {
  const order = useMemo(() => threadOrder(list), [list]), drawing = useMemo(() => svg(threads(list, 248, 108, then)), [list, then]), k = b ? order.indexOf(b) : -1, x = ((k + 0.5) / order.length) * 100;
  return <div className="threads" role="img" aria-label={`Horas de sol de cada edificio, hoy${then ? ' y con lo permitido' : ''}`} onPointerLeave={(e) => { if (e.pointerType === 'mouse') onPoint(null); }}
    onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), q = order[Math.floor(((e.clientX - r.left) / r.width) * order.length)]; if (q) onPoint({ b: q }); }}>
    <div dangerouslySetInnerHTML={drawing} />
    {k >= 0 && <span className="thread" style={{ left: `${x}%` }}><em data-side={x > 50 ? 'left' : 'right'}>{one(b!.sun!.now)} h hoy{then && `, ${one(b!.sun!.then)} h después`}</em></span>}
  </div>;
}

function Streets({ allowed, a, point, onStreet }: View) {
  const list = allowed ? a.streets.added : a.streets.today, cars = list.length ? carsOf(list[0].v) : null;
  return <>
    <h2>{allowed ? '¿Qué calles se llenarían primero?' : '¿Por dónde sale el barrio hoy?'}</h2>
    {list.length ? <>
      <Headline value={shortName(list[0].n)}>{allowed ? 'recibiría los viajes de más viviendas nuevas' : 'es la salida de más viviendas'}</Headline>
      <Ranking {...point} rows={list.map((s) => ({ id: s.n, name: shortName(s.n), value: s.v, text: `${allowed ? '+' : ''}${num(rough(s.v))} viv.`, onClick: () => onStreet(s.x, s.y) }))} />
      <p>{allowed ? 'Viviendas nuevas que saldrían por ahí hacia una avenida, si todo creciera hasta lo permitido.' : 'Viviendas que salen por ahí hacia una avenida, según el censo y los pisos de hoy.'}</p>
      <p>En {shortName(list[0].n)} {allowed ? 'serían' : 'son'} entre {num(cars![0])} y {num(cars![1])} autos {allowed ? 'más ' : ''}en la hora punta, solo de viviendas.</p>
    </> : <p>{allowed ? 'Aquí ninguna calle recibiría muchas viviendas nuevas.' : 'Aquí pocas viviendas necesitan una calle para llegar a la avenida.'}</p>}
  </>;
}
