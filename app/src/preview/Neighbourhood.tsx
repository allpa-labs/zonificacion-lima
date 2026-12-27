// Alto: the neighbourhood in 3D. This file joins the scene to the controls in ./ui. All copy is Spanish; all figures come from the tiles.
import { useEffect, useMemo, useRef, useState } from 'react';
import { CLASSES, classOf, hundred, lattice, measured } from '../city/figures.ts';
import { homesAdded } from '../city/flow.ts';
import { toMetres } from '../city/grid.ts';
import { FAMILIES, LOOKS, type Family, type Look } from '../city/looks.ts';
import { CityScene, type Lens } from '../city/scene/scene.ts';
import type { CitySource } from '../city/source.ts';
import type { Building } from '../city/types.ts';
import { PLACES } from './places.ts';
import { Headline, Legend, LensRow, Picker, Segmented, Slider, Stats } from './ui/controls.tsx';
import { CloseIcon, HeightsIcon, PlusIcon, StreetsIcon, SunIcon, ZoningIcon } from './ui/icons.tsx';
import { LayerStack, type Layer } from './ui/LayerStack.tsx';
import linea from './looks/linea.jpg';
import luna from './looks/luna.jpg';
import sol from './looks/sol.jpg';
import './preview.css';

const LAYERS: Layer<Look['id']>[] = [{ id: 'sol', name: 'Sol', picture: sol }, { id: 'luna', name: 'Luna', picture: luna }, { id: 'linea', name: 'Línea', picture: linea }];
const FAMILY_NAME: Record<Family, string> = { low: 'Vivienda baja', mid: 'Vivienda media', high: 'Vivienda alta', shops: 'Comercio', public: 'Salud, escuelas y otros', open: 'Parque', other: 'Reglamento especial' };
const CLASS_NAME = ['1–2', '3–5', '6–9', '10–15', '16+'];
const num = (v: number) => Math.round(v).toLocaleString('es-PE');
const AROUND = 400;

export function Neighbourhood({ source }: { source: CitySource }) {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<CityScene | null>(null);
  const [place, setPlace] = useState(0), [look, setLook] = useState<Look['id']>('sol'), [allowed, setAllowed] = useState(false), [lens, setLens] = useState<Lens>('none');
  const [hour, setHour] = useState(15.5), [placing, setPlacing] = useState(false), [floors, setFloors] = useState(17), [version, bump] = useState(0), [error, setError] = useState(false);
  const latest = useRef({ placing, floors }); latest.current = { placing, floors };

  useEffect(() => {
    let live = true, down = { x: 0, y: 0 };
    const el = canvas.current!, s = new CityScene(el, source, { shadow: innerWidth < 800 ? 2048 : 4096 });
    scene.current = s; (window as any).city = s;
    let queued = 0; s.onChange = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(() => live && bump((v) => v + 1)); };
    s.setLook('sol');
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
  useEffect(() => {
    if (!placing) return;
    const stop = (e: KeyboardEvent) => { if (e.key === 'Escape') setPlacing(false); };
    addEventListener('keydown', stop); return () => removeEventListener('keydown', stop);
  }, [placing]);
  const go = (i: number) => { setPlace(i); if (s?.index) { s.setProposal(null); s.goTo(...toMetres(s.index, ...PLACES[i].at)); } };
  const rule = p && s ? s.ruleAt(p.x, p.y) : null;
  const stretch = (n: number) => { setFloors(n); if (p) s!.setProposal({ ...p, floors: n }); };
  const kind = lens === 'sun' && allowed ? 'sun' : allowed ? 'allowed' : 'now';

  const zoning = lens === 'none' && look === 'sol', toggle = (l: Lens) => setLens(lens === l ? 'none' : l);
  const time = `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;

  return <>
    <main>
      <canvas ref={canvas} tabIndex={0} className={placing ? 'placing' : ''} aria-label="Modelo 3D del barrio. Arrastra para girar, clic derecho para mover, rueda para acercar." />
      <h1 className="brand">Alto<span>Lima</span></h1>
      <LayerStack label="Estilo del modelo" layers={LAYERS} value={look} onChange={setLook} />
      <div className="dock">
        <Segmented label="Momento" value={allowed ? 'allowed' : 'now'} options={[['now', 'Hoy'], ['allowed', 'Lo permitido']]} onChange={(v) => setAllowed(v === 'allowed')} />
        <Slider label="Hora del día" text={time} icon={<SunIcon />} min={7} max={17} step={0.5} value={hour} onChange={setHour} />
      </div>
      {(error || placing) && <p className="note" role="status">{error ? 'No se pudo cargar la ciudad. Recarga la página para intentarlo otra vez.' : 'Toca el lugar donde iría el edificio'}</p>}
    </main>
    <aside>
      <div className="scroll">
        <Picker label={PLACES[place].d} value={place} options={PLACES.map((q) => q.n)} onChange={go} />
        {p ? <section className="yours">
          <header><h2>Tu edificio</h2><button className="quiet" aria-label="Quitar tu edificio" onClick={() => s!.setProposal(null)}><CloseIcon /></button></header>
          <Headline value={num(s!.effect!.lost.size)}>{s!.effect!.lost.size === 1 ? 'vecino perdería' : 'vecinos perderían'} 1 h de sol o más</Headline>
          <Slider label="Pisos de tu edificio" text={`${floors} ${floors === 1 ? 'piso' : 'pisos'}`} min={1} max={40} value={floors} onChange={stretch} />
          <p>{rule?.tb ? floors <= rule.tb ? `Cabe en lo permitido: ${rule.tb} pisos en ${rule.z}.` : floors <= (rule.tm ?? 0) ? `Pasa los ${rule.tb} pisos usuales. Algunos lotes de ${rule.z} llegan a ${rule.tm}.` : `Pasa el máximo de ${rule.z}: ${rule.tm} pisos.` : 'Aquí la zonificación no fija un número de pisos.'}{s!.effect!.replaced.size ? ` Reemplaza ${s!.effect!.replaced.size} ${s!.effect!.replaced.size === 1 ? 'edificio' : 'edificios'}.` : ''}</p>
        </section> : facts && facts.n > 0 && <section>
          {kind === 'sun' && facts.dark !== null ? <Headline value={num(facts.dark)}>de {num(facts.n)} edificios perderían 1 h de sol o más</Headline>
            : allowed ? <Headline value={`+${num(Math.round(facts.homes / 10) * 10)}`}>viviendas cabrían si todo creciera hasta lo permitido</Headline>
            : <Headline value={num(facts.grow)}>de {num(facts.n)} edificios podrían crecer</Headline>}
          <p>{AROUND} m alrededor de lo que miras.</p>
        </section>}
        <section>
          <h2>Pintar el modelo</h2>
          <ul className="lenses">
            <LensRow icon={ZoningIcon} name="Zonificación" open={zoning} onToggle={() => { setLens('none'); setLook('sol'); }}><Legend items={FAMILIES.map((f) => ({ name: FAMILY_NAME[f], colour: L.blocks[f] }))} /></LensRow>
            <LensRow icon={HeightsIcon} name="Alturas" open={lens === 'height'} onToggle={() => toggle('height')}><p>{allowed ? 'Centro: pisos de hoy. Halo: pisos permitidos.' : 'Cada punto crece con los pisos de hoy.'}</p><Legend inline items={CLASS_NAME.map((name, i) => ({ name, colour: CLASSES[i].c }))} /></LensRow>
            <LensRow icon={SunIcon} name="Luz" open={lens === 'sun'} onToggle={() => toggle('sun')}><p>{p ? 'Azul: paredes que perderían 1 h de sol o más por tu edificio.' : allowed ? 'Azul: el sol que perderían paredes y suelo si todo creciera hasta lo permitido.' : 'Cada punto crece con las horas de sol que hoy llegan al suelo.'}</p></LensRow>
            <LensRow icon={StreetsIcon} name="Calles" open={lens === 'streets'} onToggle={() => toggle('streets')}><p>{allowed ? 'Más ancho: más viviendas nuevas saldrían por esa calle hacia la avenida más cercana. No es un conteo de autos.' : 'Elige “Lo permitido” para ver qué calles recibirían más viajes.'}</p></LensRow>
          </ul>
        </section>
        {facts && facts.mix.length > 0 && <section>
          <h2>{kind === 'now' ? 'Cien edificios, hoy' : kind === 'sun' ? 'Cien edificios, sol que pierden' : 'Cien edificios, con lo permitido'}</h2>
          <div className="lattice" role="img" aria-label={CLASS_NAME.map((n, i) => `${n} pisos: ${facts.share[i]} %`).join(', ')} dangerouslySetInnerHTML={{ __html: lattice(facts.mix, kind) }} />
          {kind !== 'sun' && <Legend inline items={CLASS_NAME.map((name, i) => ({ name, colour: CLASSES[i].c, value: `${facts.share[i]} %` }))} />}
          <Stats rows={[['Podrían crecer', num(facts.grow)], ['Perderían 1 h de sol o más', facts.dark === null ? 'Sin medir' : num(facts.dark)], ['Viviendas que cabrían', `+${num(Math.round(facts.homes / 10) * 10)}`]]} />
        </section>}
        <details><summary>Cómo se calcula</summary><p>{facts && facts.known > 0 ? `Cada punto es 1 % de los ${num(facts.known)} edificios con altura contada o estimada, de ${num(facts.n)}. ` : ''}El sol se simula con cielo despejado el 21 de marzo. La altura permitida se aplica a la huella actual de cada edificio. Los edificios sin altura conocida se dibujan de dos pisos. Datos: IMP, OpenStreetMap, Overture Maps, 3D-GloBFP.</p></details>
      </div>
      <div className="action"><button className="primary" aria-pressed={placing} onClick={() => setPlacing(!placing)}>{placing ? <CloseIcon /> : <PlusIcon />}{placing ? 'Cancelar' : p ? 'Probar en otro lugar' : 'Probar un edificio'}</button></div>
    </aside>
  </>;
}

function turn(b: Building): number {
  let best = 0, a = 0;
  for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[(i + 2) % b.r.length] - b.r[i], dy = b.r[(i + 3) % b.r.length] - b.r[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; a = Math.atan2(dy, dx); } }
  return (a * 180) / Math.PI;
}
