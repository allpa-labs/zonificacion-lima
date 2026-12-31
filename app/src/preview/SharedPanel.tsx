// Do parks, schools and water keep up? Today first; with the bar moved, the same things among more people.
import { AROUND } from '../city/around.ts';
import type { Shared } from '../city/services.ts';
import type { Soil } from './law.ts';
import { Headline, Ranking, type Pointing } from './ui/controls.tsx';
import { num, one } from './words.ts';

const round = (v: number, to: number) => num(Math.round(v / to) * to);
const plain = (n: string) => n.replace(/^Institución Educativa( Inicial| Privada)?( Nº?)? /i, '') || 'Colegio sin nombre';
export function SharedPanel({ s, soil, allowed, point, onGo, onRetry }: { s: Shared; soil: Soil | null; allowed: boolean; point: Pointing; onGo: (x: number, y: number) => void; onRetry: () => void }) {
  const each = (n: number) => (n > 50 ? s.park / n : 0), now = each(s.people.now), then = each(s.people.then), near = (s.schools ?? []).filter((k) => k.metres < AROUND);
  return <>
    <h2>{allowed ? '¿Alcanzarían los parques y colegios?' : '¿Qué comparte el barrio?'}</h2>
    {s.people.now < 50 ? <Headline value="Casi sin vivienda">Aquí vive muy poca gente, según nuestro estimado</Headline> : <Headline value={`${one(allowed ? then : now)} m²`}>{allowed ? `de parque por persona. Hoy son ${one(now)}` : 'de parque por persona'}</Headline>}
    <p>{num(Math.round(s.park / 100) * 100)} m² de parques para unas {round(allowed ? s.people.then : s.people.now, 100)} personas a {AROUND} m, sin contar otros jardines, canchas ni bermas{allowed ? `. Hoy son unas ${round(s.people.now, 100)}` : ''}.</p>
    {allowed && s.water > 1 && <section><h2>Agua</h2><p>Las viviendas nuevas pedirían unos <b>{round(s.water, 10)} m³ más al día</b>. No sabemos si la red alcanza: pide la factibilidad de servicios de Sedapal.</p></section>}
    {!s.schools ? <section><h2>Colegios</h2><p>No se pudo cargar la lista. <button className="again" onClick={onRetry}>Reintentar</button></p></section> : <section><h2>{near.length ? `${near.length} ${near.length === 1 ? 'colegio' : 'colegios'} a ${AROUND} m` : `Ningún colegio dibujado a ${AROUND} m`}</h2>
      <Ranking {...point} rows={s.schools.slice(0, 4).map((k) => ({ id: k.n + k.x, name: plain(k.n), value: 0, text: `${num(Math.ceil(k.metres / 10) * 10)} m`, onClick: () => onGo(k.x, k.y) }))} />
      <p>En línea recta, según OpenStreetMap. Faltan algunos chicos, y no sabemos cuántas vacantes tienen.</p></section>}
    {soil && <section><h2>El suelo, si hay un sismo</h2><p><b>{soil.zone.startsWith('Zona ') ? `${soil.zone} de 5` : 'Sin clasificar'}.</b> {soil.says}{soil.ask ? ` ${soil.ask}` : ''}</p><p className="sources">Mapa de CISMID, en el centro de la vista.</p></section>}
    <details><summary>Cómo se calcula</summary><p>Las personas salen de los pisos de hoy, ajustadas para que los tres distritos sumen su censo de 2025. El agua usa 155 litros por persona al día (RNE IS.010). Los parques son los de OpenStreetMap; no contamos bermas ni clubes. {allowed ? 'Supone que todo creciera hasta lo permitido: puede tardar décadas o no pasar.' : ''}</p></details>
  </>;
}
