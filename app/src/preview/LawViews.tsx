// The rule of one place, in the order a neighbour asks: how high, on what lot, who decides, on what ground.
import { useState } from 'react';
import { fitOn, type Books, type Law } from './law.ts';
import { num } from './words.ts';

/** From the lowest to the highest base rule, in words. */
export const rangeText = (l: Law) => (l.doubt ? `${l.doubt[0]} o ${l.doubt[1]} pisos` : l.hi! > l.lo! ? `De ${l.lo} a ${l.hi} pisos` : `${l.hi} ${l.hi === 1 ? 'piso' : 'pisos'}`);
/** What that range depends on. */
export const rangeWhy = (l: Law) => (l.doubt ? 'según a qué avenida dé el lote' : l.hi! > l.lo! ? l.from ? `según el lote: ${l.hi} desde ${num(l.from)} m²` : 'según el tamaño del lote' : '');

/** Everything between the number and its reasons that a reader must not miss. */
export function LimitNotes({ l }: { l: Law }) {
  return <>{l.guessed && <p className="unsure"><b>Es nuestro estimado.</b> El plano de alturas de esta parte de San Isidro no lo encontramos en línea. {l.upTo ? `La ordenanza admite que marque hasta ${l.upTo} pisos.` : ''} Pide el certificado.</p>}
    {l.doubt && <p className="unsure"><b>Dos cifras posibles.</b> La altura sale del ancho de la vía, y aquí hay dos cerca. Lo aclara el certificado.</p>}
    {l.street && <p className="unsure"><b>La altura puede ser otra.</b> {l.street} Pide el certificado.</p>}</>;
}

/** What fits on a lot of the reader's size, worked out by the rules of this zone. */
export function LotTool({ books, l }: { books: Books; l: Law }) {
  const [lot, setLot] = useState(300), f = fitOn(books, l.c, lot);
  return <section className="lot"><h2>¿Cuánto cabe en un lote de…?</h2>
    <label><output>{num(lot)} m²</output><input type="range" min={80} max={2000} step={10} value={lot} aria-label="Área del lote" aria-valuetext={`${lot} metros cuadrados`} onChange={(e) => setLot(+e.target.value)} /></label>
    {f.floors ? <p className="fit"><b>{f.floors} {f.floors === 1 ? 'piso' : 'pisos'}</b>{f.homes > 1 ? <>, unas <b>{num(f.homes)}</b> viviendas de 70 m²</> : ', una vivienda'}</p> : <p className="fit"><b>Menor al mínimo.</b> {f.small ? `Aquí piden ${f.small} m². Dos vecinos podrían juntar sus lotes.` : ''}</p>}
    {!!f.floors && <p>{l.c.z?.startsWith('C') ? 'Contamos la mitad como vivienda y la mitad como comercio, sin descontar área libre. ' : ''}{f.open ? `Debe dejar libre el ${f.open} % del terreno. ` : ''}{f.thin ? 'Una torre tan delgada casi no se construye: en un lote así, en la práctica cabe menos.' : 'Es un máximo: retiros, estacionamientos y ductos lo reducen.'}</p>}</section>;
}

export function WhoDecides({ l }: { l: Law }) {
  if (!l.licence) return null;
  return <section><h2>Quién decide</h2><p>La zona la fija la <b>Municipalidad de Lima</b>. La licencia la da la <b>Municipalidad de {l.licence}</b>.{l.source && ` La altura sale de: ${l.source}.`}</p>
    <details><summary>Cómo llegamos a esa altura</summary>{l.a.o.steps.map((s) => <p key={s.t}>{s.t}{s.s && <small> {s.s}</small>}</p>)}</details></section>;
}
export function Ground({ l }: { l: Law }) {
  const s = l.soil; if (!s) return null;
  return <section><h2>El suelo, si hay un sismo</h2><p><b>{s.zone === 'OZ' || s.zone === 'ZA' ? 'Sin clasificar' : s.zone}{s.zone.startsWith('Zona ') ? ' de 5' : ''}.</b> {s.says}{s.ask ? ` ${s.ask}` : ''}</p><p className="sources">Mapa de CISMID. Habla del suelo, no de si un edificio es seguro.</p></section>;
}
