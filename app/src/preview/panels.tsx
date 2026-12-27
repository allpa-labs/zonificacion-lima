// What the panel says: one question at a time, or one building. All copy is Spanish; all figures come from the tiles.
import type { Proposal, Effect } from '../city/facts.ts';
import { CLASSES, classOf, floorsOf, hundred, lattice, measured, threads, type Mix } from '../city/figures.ts';
import { homesAdded } from '../city/flow.ts';
import { FAMILIES, familyOf, type Family, type Look } from '../city/looks.ts';
import type { CityScene, Lens } from '../city/scene/scene.ts';
import { shortName } from '../city/scene/scene.ts';
import { FLOOR, How, type Building } from '../city/types.ts';
import { Headline, Legend, Ranking, Split, Stats } from './ui/controls.tsx';
import { Elevation } from './ui/Elevation.tsx';
import { CloseIcon } from './ui/icons.tsx';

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

export function LensPanel({ lens, allowed, look, a, onStreet }: { lens: Lens; allowed: boolean; look: Look; a: Around; onStreet: (x: number, y: number) => void }) {
  if (lens === 'none') return <>
    <h2>¿Qué se puede construir aquí?</h2>
    {allowed ? <Headline value={`+${tens(a.homes)}`}>viviendas cabrían si todo creciera hasta lo permitido</Headline> : <Headline value={num(a.grow)}>de {num(a.n)} edificios podrían crecer</Headline>}
    {(() => { const items = a.families.map(([f, n]) => ({ name: FAMILY_NAME[f], colour: look.id === 'sol' ? look.blocks[f] : LEGEND[f], value: num(n), share: n })); return <><Split items={items} /><Legend items={items} /></>; })()}
    <p>{look.id === 'sol' ? 'Edificios en cada zona. El suelo lleva los mismos colores.' : 'Edificios en cada zona. Con el estilo Sol, el suelo lleva estos colores.'}</p>
  </>;
  if (lens === 'height') {
    const share = CLASSES.map((_, i) => a.mix.filter((m) => classOf(allowed ? m.allowed : m.now) === i).length), low = share[0] + share[1];
    return <>
      <h2>¿Qué tan alto es el barrio?</h2>
      <Headline value={`${low} %`}>{allowed ? 'seguiría con 5 pisos o menos si todo creciera' : 'de los edificios tiene 5 pisos o menos'}</Headline>
      <div className="lattice" role="img" aria-label={CLASS_NAME.map((n, i) => `${n} pisos: ${share[i]} %`).join(', ')} dangerouslySetInnerHTML={svg(lattice(a.mix, allowed ? 'allowed' : 'now'))} />
      <Legend inline items={CLASS_NAME.map((name, i) => ({ name, colour: CLASSES[i].c, value: `${share[i]} %` }))} />
      <p>Cada punto es 1 % de los {num(a.known)} edificios con altura contada o estimada. {allowed ? 'El halo es lo que podrían crecer.' : 'Más grande, más pisos.'}</p>
    </>;
  }
  if (lens === 'sun') return <>
    <h2>¿Quién perdería sol?</h2>
    {a.dark === null ? <p>Aquí todavía no medimos el sol.</p> : <>
      {allowed ? <Headline value={num(a.dark)}>de {num(a.n)} edificios perderían 1 h de sol o más</Headline> : <Headline value={`${one(a.hours!)} h`}>de sol reciben hoy las paredes, en promedio</Headline>}
      <div className="threads" role="img" aria-label="Horas de sol de cada edificio, hoy y con lo permitido" dangerouslySetInnerHTML={svg(threads(a.list, 272, 128))} />
      <ul className="legend inline pair"><li><i style={{ background: '#e2ab2f' }} />Hoy</li><li><i style={{ background: look.lost }} />Con lo permitido</li></ul>
      <p>Cada hilo es un edificio, del más oscuro al más soleado, de 0 a 7 horas.</p></>}
  </>;
  return <>
    <h2>¿Qué calles se llenarían primero?</h2>
    {a.streets.length ? <><Headline value={shortName(a.streets[0].n)}>recibiría los viajes de más viviendas nuevas</Headline>
      <Ranking rows={a.streets.map((s) => ({ name: shortName(s.n), value: s.v, text: `+${num(s.v)}`, onClick: () => onStreet(s.x, s.y) }))} />
      <p>Viviendas nuevas que saldrían por ahí hacia la avenida más cercana, si todo creciera hasta lo permitido. Compara calles; no cuenta autos.</p></> : <p>Aquí ninguna calle recibiría muchas viviendas nuevas.</p>}
  </>;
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
    <button className="act" onClick={onTry}>{b ? 'Probar otro edificio aquí' : 'Probar un edificio aquí'}</button>
  </>;
}

export function TryPanel({ p, effect, rule, stale, onFloors, onSettle, onClose }: { p: Proposal; effect: Effect | null; rule: Rule; stale: boolean; onFloors: (n: number) => void; onSettle: () => void; onClose: () => void }) {
  const n = effect?.lost.size ?? 0, over = rule?.tb ? p.floors > Math.max(rule.tb, rule.tm ?? 0) : false, fits = rule?.tb ? p.floors <= rule.tb : false;
  return <>
    <div className="top"><h2>Tu edificio</h2><button className="round" aria-label="Quitar tu edificio" onClick={onClose}><CloseIcon /></button></div>
    <div data-stale={stale}><Headline value={num(n)}>{n === 1 ? 'vecino perdería' : 'vecinos perderían'} 1 h de sol o más</Headline></div>
    <div className="side">
      <Elevation allowed={rule?.tb} most={rule?.tm} value={p.floors} onChange={onFloors} onSettle={onSettle} />
      <div className="verdict" data-over={over}><strong>{floorsText(p.floors)}</strong>
        <p>{!rule?.tb ? 'La zona no fija un número de pisos.' : fits ? `Cabe: la zona permite ${rule.tb}.` : over ? `Pasa el máximo de la zona: ${Math.max(rule.tb, rule.tm ?? 0)}.` : `Pasa los ${rule.tb} usuales. Algunos lotes llegan a ${rule.tm}.`}</p>
        <p>{zoneText(rule)}</p>{!!effect?.replaced.size && <p>Reemplaza {effect.replaced.size} {effect.replaced.size === 1 ? 'edificio' : 'edificios'}.</p>}</div>
    </div>
    <p>Súbelo o bájalo aquí o en el modelo. Toca otro lugar para moverlo.</p>
  </>;
}
