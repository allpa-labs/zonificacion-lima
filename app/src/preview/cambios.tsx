import '@fontsource-variable/geist';
import { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { changeName, dayText, loadChanges, whenText, type Change } from './changes.ts';
import './cambios.css';

/** The shape of the blocks that changed, small, north up: enough to tell one place from another. */
function Shape({ rings }: { rings: Change['rings'] }) {
  const all = rings.flat(), x = all.map((p) => p[0]), y = all.map((p) => p[1]), x0 = Math.min(...x), y1 = Math.max(...y), w = (Math.max(...x) - x0) * 0.984, h = y1 - Math.min(...y), k = 40 / Math.max(w, h), dx = (44 - w * k) / 2, dy = (44 - h * k) / 2;
  return <svg viewBox="0 0 44 44" aria-hidden="true"><path d={rings.map((r) => `${r.map(([a, b], i) => `${i ? 'L' : 'M'}${((a - x0) * 0.984 * k + dx).toFixed(1)} ${((y1 - b) * k + dy).toFixed(1)}`).join('')}Z`).join('')} /></svg>;
}
/** The district in the address, or nothing when it is mistyped. */
const asked = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
export function Changes({ list }: { list: Change[] }) {
  const [at, setAt] = useState(asked), [copied, setCopied] = useState(false);
  const places = useMemo(() => [...new Set(list.map((c) => c.district))].sort((a, b) => a.localeCompare(b, 'es')), [list]), here = places.includes(at) ? at : null, shown = list.filter((c) => !here || c.district === here), years = [...new Set(shown.map((c) => c.year))];
  const pick = (d: string | null) => { setAt(d ?? ''); history.replaceState(null, '', d ? `#${encodeURIComponent(d)}` : location.pathname); };
  const feed = new URL('./data/cambios.xml', location.href).href, copy = async () => { try { await navigator.clipboard.writeText(feed); setCopied(true); setTimeout(() => setCopied(false), 2400); } catch { location.href = feed; } };
  return <>
    <h1>Cambios de zonificación</h1>
    <p className="lead">Los cambios que conocemos: qué manzanas, con qué ordenanza. Toca una para verla en 3D.</p>
    <nav aria-label="Distrito"><button aria-pressed={!here} onClick={() => pick(null)}>Todos</button>{places.map((d) => <button key={d} aria-pressed={here === d} onClick={() => pick(d)}>{d}</button>)}</nav>
    {years.map((y) => <section key={y} aria-labelledby={`y${y}`}><h2 id={`y${y}`}>{y}</h2><ul>{shown.filter((c) => c.year === y).map((c) => <li key={c.id}><a href={`./modelo.html?cambio=${c.id}`}><Shape rings={c.rings} /><span><b>{changeName(c)}</b><small>{c.near && (c.from || c.note) ? `${c.rings.length > 1 ? 'Cerca de ' : ''}${c.near}, ` : ''}{c.district}{c.rings.length > 1 ? `, ${c.rings.length} manzanas o partes de manzana` : ''}. Ordenanza {c.num}-MML{c.note?.publicada ? `, ${whenText(c)}` : ''}</small></span></a></li>)}</ul></section>)}
    <aside><h2>Entérate del próximo</h2><p>Pega esta dirección en un lector de noticias, como Feedly, y te avisará cuando agreguemos un cambio.</p><button className="feed" onClick={copy}>{copied ? 'Dirección copiada' : 'Copiar la dirección del canal'}</button></aside>
    <footer><p>Salen de las capas públicas del Instituto Metropolitano de Planificación. Tenemos {years.length ? `los de ${[...new Set(list.map((c) => c.year))].sort().join(', ')}` : 'pocos'}: de los demás años no sabemos, y no seguimos los proyectos que aún se discuten. Actualizamos la lista a mano. La última revisión fue el {dayText(list.reduce((a, c) => (c.seen > a ? c.seen : a), ''))}. El texto que vale es el de la ordenanza.</p></footer>
  </>;
}
function Page() {
  const [list, setList] = useState<Change[] | null>(null), [failed, setFailed] = useState(false), load = () => { setFailed(false); loadChanges().then(setList).catch(() => setFailed(true)); };
  useEffect(load, []);
  return <main><a className="home" href="./modelo.html">Alto</a>{list ? <Changes list={list} /> : failed ? <p role="alert">No se pudo cargar la lista. <button className="feed" onClick={load}>Intentar otra vez</button></p> : <p role="status">Cargando…</p>}</main>;
}
const root = typeof document === 'undefined' ? null : document.getElementById('root'); if (root) createRoot(root).render(<Page />);
