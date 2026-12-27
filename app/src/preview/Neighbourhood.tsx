// The three looks side by side on the real city, so one can be chosen. All copy is Spanish; all figures come from the tiles.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSES, classOf, hundred, lattice, measured } from '../city/figures.ts';
import { homesAdded } from '../city/flow.ts';
import { toMetres } from '../city/grid.ts';
import { FAMILIES, LOOKS, type Family, type Look } from '../city/looks.ts';
import { CityScene, type Lens } from '../city/scene/scene.ts';
import type { CitySource } from '../city/source.ts';
import type { Building } from '../city/types.ts';
import { PLACES } from './places.ts';
import './preview.css';

const LOOK_NAME: Record<Look['id'], string> = { lamina: 'Lámina', maqueta: 'Maqueta', parcela: 'Parcela' };
const FAMILY_NAME: Record<Family, string> = { low: 'Vivienda baja', mid: 'Vivienda media', high: 'Vivienda alta', shops: 'Comercio', public: 'Salud, educación y otros usos', open: 'Parque', other: 'Reglamento especial' };
const LENSES: [Lens, string][] = [['none', 'Nada'], ['height', 'Alturas'], ['sun', 'Sol'], ['streets', 'Calles']];
const CLASS_NAME = ['1–2', '3–5', '6–9', '10–15', '16+'];
const num = (v: number) => Math.round(v).toLocaleString('es-PE');
const AROUND = 400;

export function Neighbourhood({ source }: { source: CitySource }) {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<CityScene | null>(null);
  const [place, setPlace] = useState(0), [look, setLook] = useState<Look['id']>('parcela'), [allowed, setAllowed] = useState(false), [lens, setLens] = useState<Lens>('none');
  const [hour, setHour] = useState(15.5), [placing, setPlacing] = useState(false), [floors, setFloors] = useState(17), [version, bump] = useState(0), [error, setError] = useState(false);
  const latest = useRef({ placing, floors }); latest.current = { placing, floors };

  useEffect(() => {
    let live = true, down = { x: 0, y: 0 };
    const el = canvas.current!, s = new CityScene(el, source, { shadow: innerWidth < 800 ? 2048 : 4096 });
    scene.current = s; (window as any).city = s;
    let queued = 0; s.onChange = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => live && bump((v) => v + 1)); };
    s.setLook('parcela');
    source.index().then((ix) => (live ? s.start(...toMetres(ix, ...PLACES[0].at)) : undefined)).catch(() => live && setError(true));
    const start = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const click = (e: PointerEvent) => {
      if (!latest.current.placing || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return;
      const r = el.getBoundingClientRect(), p = s.pick((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (!p) return;
      s.setProposal({ x: p.x, y: p.y, floors: latest.current.floors, w: 18, d: 22, rot: p.building ? turn(p.building) : 0 }); setPlacing(false); setAllowed(false); setLens('sun');
    };
    el.addEventListener('pointerdown', start); el.addEventListener('pointerup', click);
    return () => { live = false; el.removeEventListener('pointerdown', start); el.removeEventListener('pointerup', click); s.dispose(); };
  }, [source]);
  useEffect(() => { scene.current?.setLook(look); document.documentElement.dataset.look = look; }, [look]);
  useEffect(() => { scene.current?.setTime(allowed); }, [allowed]);
  useEffect(() => { scene.current?.setLens(lens); }, [lens]);
  useEffect(() => { scene.current?.setSun(3, 21, hour); }, [hour]);

  const s = scene.current, L = LOOKS.find((l) => l.id === look)!, p = s?.proposal ?? null;
  const facts = useMemo(() => {
    if (!s?.index) return null;
    const c = s.controls.target, list = s.near().filter((b) => b.zone && Math.hypot(b.r[0] - c.x, b.r[1] - c.y) < AROUND), known = list.filter(measured), mix = hundred(known);
    const share = CLASSES.map((_, i) => mix.filter((m) => classOf(allowed ? m.allowed : m.now) === i).length);
    return { n: list.length, known: known.length, grow: list.filter((b) => b.allowed > b.h + 1).length, dark: list.some((b) => b.sun) ? list.filter((b) => (b.sun?.lost ?? 0) >= 1).length : null, homes: list.reduce((a, b) => a + homesAdded(b), 0), mix, share };
  }, [version, allowed]);
  const go = (i: number) => { setPlace(i); if (s?.index) { s.setProposal(null); s.goTo(...toMetres(s.index, ...PLACES[i].at)); } };
  const rule = p && s ? s.ruleAt(p.x, p.y) : null;
  const stretch = (n: number) => { setFloors(n); if (p) s!.setProposal({ ...p, floors: n }); };
  const kind = lens === 'sun' && allowed ? 'sun' : allowed ? 'allowed' : 'now';

  return <>
    <main>
      <canvas ref={canvas} tabIndex={0} className={placing ? 'placing' : ''} aria-label="Modelo 3D del barrio. Arrastra para girar, clic derecho para mover, rueda para acercar." />
      <header>
        <strong>Cuántos pisos</strong>
        <div className="seg looks" role="group" aria-label="Estilo del modelo">{LOOKS.map((l) => <button key={l.id} aria-pressed={look === l.id} onClick={() => setLook(l.id)}><i style={{ background: `linear-gradient(135deg, ${l.wall} 0 34%, ${l.blocks.mid === '#ffffff' ? l.ink : l.blocks.mid} 34% 67%, ${l.added} 67%)` }} />{LOOK_NAME[l.id]}</button>)}</div>
      </header>
      <footer>
        <div className="seg time" role="group" aria-label="Momento"><button aria-pressed={!allowed} onClick={() => setAllowed(false)}>Hoy</button><button aria-pressed={allowed} onClick={() => setAllowed(true)}>Lo permitido</button></div>
        <label className="hour"><span>Sol a las {Math.floor(hour)}:{hour % 1 ? '30' : '00'}</span><input type="range" min={7} max={17} step={0.5} value={hour} onChange={(e) => setHour(+e.target.value)} /></label>
      </footer>
      {error && <p className="note">No se pudo cargar la ciudad. Recarga la página para intentarlo otra vez.</p>}
      {placing && <p className="note">Haz clic donde quieras poner el edificio</p>}
    </main>
    <aside>
      <label className="place"><span>{PLACES[place].d}</span><select value={place} onChange={(e) => go(+e.target.value)}>{PLACES.map((q, i) => <option key={q.n} value={i}>{q.n}</option>)}</select></label>
      <section>
        <h2>Ver sobre el modelo</h2>
        <div className="seg wide" role="group" aria-label="Capa">{LENSES.map(([k, n]) => <button key={k} aria-pressed={lens === k} onClick={() => setLens(k)}>{n}</button>)}</div>
        <p>{lens === 'sun' ? (p ? 'Azul: paredes que perderían 1 h de sol o más por tu edificio.' : allowed ? 'Azul: el sol que perderían paredes y suelo si todo creciera hasta lo permitido.' : 'Cada punto crece con las horas de sol que hoy llegan al suelo.') : lens === 'height' ? (allowed ? 'Centro: pisos de hoy. Halo: pisos permitidos. Un punto cada 25 m.' : 'Cada punto crece con los pisos de hoy. Uno cada 25 m.') : lens === 'streets' ? (allowed ? 'Más ancho: más viviendas nuevas saldrían por esa calle hacia la avenida más cercana. No es un conteo de autos.' : 'Elige “Lo permitido” para ver qué calles recibirían más viajes.') : look === 'parcela' ? 'El color de cada manzana es su zonificación.' : 'Solo volumen, sombra y línea.'}</p>
        {look === 'parcela' && lens === 'none' && <ul className="key">{FAMILIES.map((f) => <li key={f}><i style={{ background: L.blocks[f] }} />{FAMILY_NAME[f]}</li>)}</ul>}
      </section>
      <section className="try">
        {p ? <>
          <h2>Tu edificio</h2>
          <label className="floors"><output>{floors} pisos</output><input type="range" min={1} max={40} value={floors} onChange={(e) => stretch(+e.target.value)} /></label>
          <p>{rule?.tb ? floors <= rule.tb ? `Cabe en lo permitido: ${rule.tb} pisos en ${rule.z}.` : floors <= (rule.tm ?? 0) ? `Pasa los ${rule.tb} pisos usuales. Algunos lotes de ${rule.z} llegan a ${rule.tm}.` : `Pasa el máximo de ${rule.z}: ${rule.tm} pisos.` : 'Aquí la zonificación no fija un número de pisos.'}</p>
          <p><b>{s!.effect!.lost.size}</b> edificios vecinos perderían 1 h de sol o más{s!.effect!.replaced.size ? `. Reemplaza ${s!.effect!.replaced.size}` : ''}.</p>
          <button className="line" onClick={() => s!.setProposal(null)}>Quitar</button>
        </> : <button className="main" aria-pressed={placing} onClick={() => setPlacing(!placing)}>{placing ? 'Cancelar' : 'Probar un edificio'}</button>}
      </section>
      {facts && facts.n > 0 && <section>
        <h2>{AROUND} m a la redonda, {kind === 'now' ? 'hoy' : kind === 'sun' ? 'sol que se pierde' : 'lo permitido'}</h2>
        {facts.mix.length > 0 && <div className="lattice" role="img" aria-label={CLASS_NAME.map((n, i) => `${n} pisos: ${facts.share[i]} %`).join(', ')} dangerouslySetInnerHTML={{ __html: lattice(facts.mix, kind) }} />}
        {kind !== 'sun' && <ul className="key row">{CLASS_NAME.map((n, i) => <li key={n}><i style={{ background: CLASSES[i].c }} />{n}<b>{facts.share[i]} %</b></li>)}</ul>}
        <p>Cada punto es 1 % de los {num(facts.known)} edificios con altura contada o estimada, de {num(facts.n)}.</p>
        <dl><div><dt>Podrían crecer</dt><dd>{num(facts.grow)}</dd></div><div><dt>Perderían 1 h de sol o más</dt><dd>{facts.dark === null ? 'Sin medir' : num(facts.dark)}</dd></div><div><dt>Viviendas que cabrían</dt><dd>+{num(Math.round(facts.homes / 10) * 10)}</dd></div></dl>
      </section>}
      <small>Simulación con cielo despejado el 21 de marzo. Aplica la altura permitida a la huella actual de cada edificio. Datos: IMP, OpenStreetMap, Overture Maps, 3D-GloBFP.</small>
    </aside>
  </>;
}
/** Line a new building up with the longest wall of the one it stands on. */
function turn(b: Building): number {
  let best = 0, a = 0;
  for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[(i + 2) % b.r.length] - b.r[i], dy = b.r[(i + 3) % b.r.length] - b.r[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; a = Math.atan2(dy, dx); } }
  return (a * 180) / Math.PI;
}
