// Alto: the neighbourhood in 3D. This file joins the scene to the panel and the controls.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lookAround } from '../city/around.ts';
import { besides, moved, proposalOn, type Proposal } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { toMetres } from '../city/grid.ts';
import { homesAdded } from '../city/flow.ts';
import { inShape } from '../city/light.ts';
import { LOOKS, type Family, type Look } from '../city/looks.ts';
import { shortName, type Box } from '../city/names.ts';
import { CityScene, type Focus, type Lens } from '../city/scene/scene.ts';
import type { CitySource } from '../city/source.ts';
import { FLOOR, type Building, type Shape } from '../city/types.ts';
import { PlacePanel, TryPanel } from './BuildingPanels.tsx';
import { describe } from './describe.ts';
import { LensPanel } from './LensPanel.tsx';
import { PLACES } from './places.ts';
import { Switch, Tabs } from './ui/controls.tsx';
import { GrowBar } from './ui/GrowBar.tsx';
import { Guide, once, type Step } from './ui/Guide.tsx';
import { BalanceIcon, DrawIcon, HeightsIcon, ModelIcon, PlanIcon, StreetsIcon, SunIcon, ZoningIcon } from './ui/icons.tsx';
import { LayerStack, type Layer } from './ui/LayerStack.tsx';
import { Pin } from './ui/Pin.tsx';
import { DrawLine, EditLine, type Stage } from './ui/Polyline.tsx';
import { Search, type Found } from './ui/Search.tsx';
import { SunArc } from './ui/SunArc.tsx';
import { Tag } from './ui/Tag.tsx';
import { usePointing } from './usePointing.ts';
import { floorsText } from './words.ts';
import linea from './looks/linea.jpg';
import luna from './looks/luna.jpg';
import sol from './looks/sol.jpg';
import './preview.css';

const LAYERS: Layer<Look['id']>[] = [{ id: 'sol', name: 'Sol', picture: sol }, { id: 'luna', name: 'Luna', picture: luna }, { id: 'linea', name: 'Línea', picture: linea }];
const TABS: { id: Lens; name: string; icon: typeof SunIcon }[] = [{ id: 'none', name: 'Zonas', icon: ZoningIcon }, { id: 'height', name: 'Alturas', icon: HeightsIcon }, { id: 'sun', name: 'Luz', icon: SunIcon }, { id: 'streets', name: 'Calles', icon: StreetsIcon }];
const VISIT = once('alto.guia.2');
interface Spot { x: number; y: number; b: Building | null }
/** m²: from a shed to a whole block */
const LIMITS = { min: 20, max: 8000 };
const wide = () => innerWidth > 800;

export function Neighbourhood({ source }: { source: CitySource }) {
  const main = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), names = useRef<HTMLCanvasElement>(null), scene = useRef<CityScene | null>(null), pin = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), reach = useRef<HTMLDivElement>(null), followers = useRef(new Set<() => void>());
  const [name, setName] = useState(PLACES[0].n), [look, setLook] = useState<Look['id']>('sol'), /** 0 today, 1 all that zoning allows */ [grown, setGrown] = useState(0), [plan, setPlan] = useState(false), [lens, setLens] = useState<Lens>('none'), /** a new building opens on all its readings together */ [whole, setWhole] = useState(true), [guide, setGuide] = useState(() => !VISIT.seen()), [hour, setHour] = useState(15.5);
  const [spot, setSpot] = useState<Spot | null>(null), [version, bump] = useState(0), [error, setError] = useState(false), [note, setNote] = useState('Toca cualquier edificio'), [stale, setStale] = useState(false), /** drawing an outline, and whether to go back to 3D after it */ [drawing, setDrawing] = useState<{ back: boolean } | null>(null);
  const pointing = usePointing(), { over, under, kept } = pointing;
  /** a searched house, until its tile has arrived */
  const looking = useRef<[number, number] | null>(null), held = useRef<{ x: number; y: number; z: () => number } | null>(null), settling = useRef(0);

  const allowed = grown > 0, s = scene.current, p = s?.proposal ?? null, L = LOOKS.find((l) => l.id === look)!;
  const choose = useCallback((q: Spot | null) => { scene.current?.select(q?.b ?? null); setSpot(q); if (q) setNote(''); panel.current?.scrollTo(0, 0); }, []);
  const tap = useRef<(u: number, v: number) => void>(() => {});
  tap.current = (u, v) => {
    if (drawing || scene.current?.proposal) return;
    const q = scene.current?.pick(u, v); if (!q) return;
    choose({ x: q.x, y: q.y, b: q.building });
  };

  /** Tell the model where the controls are, so no street name is written under them. */
  const cover = useRef(() => {});
  cover.current = () => {
    const el = canvas.current!, o = el.getBoundingClientRect();
    scene.current?.setCovered([...el.parentElement!.parentElement!.querySelectorAll('main>header>*,.dock>*,.stack *,.note,aside')].map((q) => q.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top].map(Math.round) as Box));
  };
  /** What stands under the mouse, in the words of the open layer, and what a click there would do. */
  const sweep = useRef<(u: number, v: number) => void>(() => {});
  sweep.current = (u, v) => {
    const c = scene.current; if (!c?.index || drawing || c.proposal || spot) return pointing.sweep(null);
    const q = c.pick(u, v), b = q?.building ?? null; if (!q) return pointing.sweep(null);
    pointing.sweep({ ...describe(lens, allowed, b, b ? b.zone : c.ruleAt(q.x, q.y)?.z, lens === 'streets' && !b ? c.streetAt(q.x, q.y) : null, busy), b, hint: b ? 'Clic para ver este edificio' : 'Clic para ver este lugar' });
  };

  useEffect(() => {
    let live = true, queued = 0, down = { x: 0, y: 0 };
    const el = canvas.current!, c = new CityScene(el, source, wide() ? { shadow: 4096 } : { shadow: 2048, share: 0.75 });
    scene.current = c; (window as any).city = c;
    c.onChange = () => {
      const w = looking.current;
      if (w) { const b = c.near().find((k) => inShape(k, ...w)); if (b) { looking.current = null; choose({ x: w[0], y: w[1], b }); } else if (c.ready) { looking.current = null; setNote('Estás en tu calle. Toca tu edificio.'); } }
      cancelAnimationFrame(queued); queued = requestAnimationFrame(() => live && bump((v) => v + 1));
    };
    c.onFrame = () => {
      document.documentElement.style.setProperty('--g', c.grown.toFixed(3));
      const put = (o: HTMLElement | null, at: [number, number, number] | null) => { if (!o) return; o.hidden = !at; if (at) { const [u, v] = c.project(...at); o.style.transform = `translate(${(u * el.clientWidth).toFixed(1)}px,${(v * el.clientHeight).toFixed(1)}px)`; } };
      const h = held.current; put(pin.current, h && [h.x, h.y, h.z()]);
      // the circle's label sits on its near side, or on the first side that the controls leave free
      const free = (q: [number, number] | null) => { if (!q) return false; const [u, v] = c.project(...q, 0), x = u * el.clientWidth, y = v * el.clientHeight; return x > 90 && x < el.clientWidth - (wide() ? 400 : 90) && y > (wide() ? 80 : 120) && y < el.clientHeight - (wide() ? 130 : 100); };
      const q = [0, -0.8, 0.8, -1.6, 1.6, Math.PI].map((t) => c.ringAt(t)).find(free); put(reach.current, q ? [...q, 0] : null);
      for (const f of followers.current) f();
    };
    const inset = () => { c.setInset(wide() ? 304 : 0); cover.current(); }; c.setNames(names.current!); inset(); addEventListener('resize', inset);
    c.setLook('sol');
    source.index().then((ix) => (live ? c.start(...toMetres(ix, ...PLACES[0].at)) : undefined)).catch(() => live && setError(true));
    const start = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const click = (e: PointerEvent) => { if (e.button || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; const r = el.getBoundingClientRect(); tap.current((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    // at most one look under the mouse every 40 ms, always ending where it stopped; none while it drags
    let waiting = 0, at = [0, 0]; const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (e.buttons) return out(); const r = el.getBoundingClientRect(); at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; waiting ||= window.setTimeout(() => { waiting = 0; sweep.current(at[0], at[1]); }, 40); }, out = () => { clearTimeout(waiting); waiting = 0; pointing.sweep(null); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out);
    el.addEventListener('pointerdown', start); el.addEventListener('pointerup', click);
    return () => { live = false; clearTimeout(settling.current); clearTimeout(waiting); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); removeEventListener('resize', inset); el.removeEventListener('pointerdown', start); el.removeEventListener('pointerup', click); c.dispose(); };
  }, [source, choose]);
  useEffect(() => { scene.current?.setLook(look); document.documentElement.dataset.look = look; }, [look]);
  useEffect(() => { scene.current?.setLens(lens); }, [lens]);
  useEffect(pointing.clear, [lens, spot, drawing, s?.proposal]);
  useEffect(() => {
    const c = scene.current; if (!c) return;
    const lit = over ?? kept, row = lit && 'row' in lit ? lit.row : null;
    const f: Focus | null = row === null ? null : lens === 'none' ? { kind: 'family', id: row as Family } : lens === 'height' ? { kind: 'class', id: +row } : lens === 'streets' ? { kind: 'street', id: row } : null;
    c.focus(f); if (!spot && !c.proposal) c.select(over && 'b' in over ? over.b : under?.b ?? null);
  }, [over, kept, under]);
  useEffect(() => { scene.current?.setSun(3, 21, hour); }, [hour]);

  const time = (v: boolean) => { scene.current?.setTime(v); setGrown(v ? 1 : 0); }, hold = (v: number) => { scene.current?.hold(v); setGrown(v); };
  const view = (v: boolean) => { scene.current?.setPlan(v); setPlan(v); };
  const show = (l: Lens | 'all') => { setWhole(l === 'all'); if (l === 'all') { setLens('sun'); return; } setLens(l); };
  const settle = () => { clearTimeout(settling.current); if (!stale) return; const c = scene.current!; c.setProposal(c.proposal); setStale(false); };
  /** The building follows the hand at once; what it does to the others is measured when the hand rests. */
  const change = (q: Proposal) => { const c = scene.current!; c.draft(q); setStale(true); bump((v) => v + 1); clearTimeout(settling.current); settling.current = window.setTimeout(() => { c.setProposal(c.proposal); setStale(false); }, 220); };
  const pull = (floors: number) => { const q = scene.current!.proposal; if (q && floors !== q.floors) change({ ...q, floors }); };
  const reshape = (s: Shape) => change(proposalOn(s, scene.current!.proposal!.floors));
  const place = (s: Shape) => {
    const c = scene.current!, q = proposalOn(s, 8); q.floors = Math.min(30, c.ruleAt(q.x, q.y)?.tb ?? 8);
    c.select(null); setSpot(null); setNote(''); time(false); setLens('sun'); setWhole(true); c.setProposal(q); panel.current?.scrollTo(0, 0); return q;
  };
  const leave = () => { clearTimeout(settling.current); setStale(false); const c = scene.current!; if (c.proposal) { c.setProposal(null); if (whole) setLens('none'); } choose(null); };
  const escape = useRef(leave); escape.current = () => { if (guide) { if (!drawing) endGuide(); } else if (!drawing && (spot || p)) leave(); else pointing.clear(); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest?.('.search,.stack')) escape.current(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  /** Leave the page as a newcomer would find it: today, no building, the first question. */
  const reset = () => { leave(); setLens('none'); time(false); };
  const endGuide = () => { VISIT.keep(); setGuide(false); reset(); };
  /** A building near the middle that could be another one, for the guide to try. */
  const example = () => {
    if (!s) return; const c = s.controls.target; let best: Building | null = null, d = 450;
    for (const b of s.near()) { const m = middle(b), l = Math.hypot(m.x - c.x, m.y - c.y); if (l < d && b.area > 250 && b.area < 900 && b.allowed > b.h + 6 && homesAdded(b) > 0) { d = l; best = b; } }
    if (best) { const m = middle(best); place(best); s.turn(0.15, [m.x, m.y]); }
  };
  const steps: Step[] = [
    { title: 'Así es el barrio hoy', text: `${matchMedia('(pointer:coarse)').matches ? 'Gíralo con un dedo y acércate con dos.' : 'Arrastra para girarlo y usa la rueda para acercarte.'} Toca un edificio para ver cuántos pisos tiene y cuántos permite la zona.`, enter: () => { reset(); s?.turn(0.5); } },
    { title: 'Así podría crecer', text: 'En dorado, lo que la zonificación deja construir. Mueve la barra para ir de hoy a lo permitido.', target: '.grow', clear: true, enter: () => { choose(null); time(true); } },
    { title: 'Míralo por capas', text: 'Con la barra en hoy describen el presente. Al moverla, dicen qué cambiaría.', target: 'aside', clear: true, enter: () => choose(null), parts: [
      { name: 'Zonas', text: 'qué se puede construir', show: () => show('none') }, { name: 'Alturas', text: 'qué tan alto sería', show: () => show('height') },
      { name: 'Luz', text: 'quién perdería sol', show: () => show('sun') }, { name: 'Calles', text: 'cuáles se llenarían primero', show: () => show('streets') }] },
    { title: '¿Y si se construye esto?', text: 'Un edificio de ejemplo. El balance resume cómo le cae al barrio: más lleno es mejor. La i explica cada puntaje.', target: 'aside', clear: true, enter: example },
    { title: 'Ahora explora', text: 'Busca tu calle y mira qué puede cambiar. También puedes dibujar un edificio y ver su impacto hipotético.', target: '.search', enter: reset },
  ];
  const draw = () => { if (guide) { VISIT.keep(); setGuide(false); } leave(); setNote(''); time(false); setDrawing({ back: !plan }); view(true); };
  const drawn = (r: number[] | null) => { const q = r && place({ r }); if (drawing?.back) { scene.current?.setPlan(false, q ? [q.x, q.y] : undefined); setPlan(false); } setDrawing(null); if (!q) setNote('Toca cualquier edificio'); };
  const stage = useMemo<Stage>(() => ({ surface: canvas, ground: (u, v) => scene.current!.ground(u, v), screen: (x, y) => scene.current!.project(x, y, 0), follow: (f) => { followers.current.add(f); return () => void followers.current.delete(f); } }), []);
  /** A first side leans to the walls around it. */
  const grain = useCallback((x: number, y: number) => { let best: Building | null = null, d = 60; for (const b of scene.current!.near()) { const l = Math.hypot(b.r[0] - x, b.r[1] - y); if (b.area > 40 && l < d) { d = l; best = b; } } return best ? longest(best) : undefined; }, []);
  const go = (f: Found, say?: string) => {
    if (!s?.index) return;
    const [x, y] = toMetres(s.index, f.lng, f.lat); setDrawing(null); leave(); setName(f.name); setNote(say ?? (f.house ? '' : 'Toca cualquier edificio'));
    looking.current = f.house ? [x, y] : null; s.goTo(x, y); s.onChange();
  };

  const a = useMemo(() => (s?.index ? lookAround(s.loaded(), s.controls.target.x, s.controls.target.y) : null), [version, s]), busy = a ? (allowed ? a.streets.added : a.streets.today) : [];
  /** The guide waits for the first view, then stays through every later load. */
  const opened = useRef(false); if (a && s?.ready) opened.current = true;
  const here = p ?? spot, rule = here && s?.index ? s.ruleAt(here.x, here.y) : null;
  const beside = useMemo(() => p && besides(p, s!.near(), s!.effect?.replaced), [p, s, version]), route = p && lens === 'streets' ? s!.route : null;
  const ringText = !p ? '' : lens === 'sun' ? `Pierden 1 h de sol hasta ${Math.round(s!.effect?.reach ?? 0)} m` : lens === 'height' ? 'Vecinos a 100 m' : route ? `${Math.round(route.metres)} m hasta ${route.avenue ? shortName(route.avenue) : 'la avenida'}` : '';
  held.current = p ? { x: p.x, y: p.y, z: () => scene.current!.proposal ? scene.current!.proposal.floors * FLOOR : 0 } : spot?.b ? { ...middle(spot.b), z: () => spot.b!.h + (spot.b!.allowed - spot.b!.h) * scene.current!.grown } : null;
  useEffect(() => { cover.current(); s?.onFrame(); });
  const perFloor = () => { const c = scene.current!, q = c.proposal!, H = canvas.current!.clientHeight; return ((c.project(q.x, q.y, 0)[1] - c.project(q.x, q.y, 10 * FLOOR)[1]) * H) / 10; };

  return <div className="alto" data-drawing={!!drawing} data-mine={!!p} data-under={!!under}>
    <main ref={main}>
      <canvas ref={canvas} tabIndex={0} aria-label="Modelo 3D del barrio. En 3D, arrastra para girar y usa el clic derecho para mover. En plano, arrastra para mover. Rueda para acercar. Toca un edificio, o pulsa Entrar para elegir el del centro." onKeyDown={(e) => { if (e.key === 'Enter') { const c = scene.current!; tap.current(...c.project(c.controls.target.x, c.controls.target.y, 0)); } }} />
      <canvas className="names" ref={names} aria-hidden="true" />
      <Tag stage={main} title={under?.title ?? ''} hint={under?.hint ?? ''} />
      {held.current && <Pin ref={pin} text={floorsText(p ? p.floors : floorsOf(spot!.b!.h + (spot!.b!.allowed - spot!.b!.h) * grown))} {...(p && !plan ? { floors: p.floors, perFloor, onPull: pull, onSettle: settle } : {})} />}
      {p && <div className="reach" ref={reach} hidden><span>{ringText}</span></div>}
      {drawing && <DrawLine stage={stage} limits={LIMITS} grain={grain} onDone={drawn} onCancel={() => drawn(null)} />}
      {p && plan && <EditLine stage={stage} ring={p.r} limits={LIMITS} label="Tu edificio. Usa las flechas para moverlo." onReshape={(r) => reshape({ r })} onMove={(dx, dy) => reshape(moved(p, dx, dy))} onSettle={settle} />}
      <header><h1>Alto</h1><Search load={() => source.streets()} places={PLACES} value={name} onFound={go} />
        <Switch label="Vista" value={plan ? 'plan' : 'model'} options={[{ id: 'model', name: '3D', icon: ModelIcon }, { id: 'plan', name: 'Plano', icon: PlanIcon }]} onChange={(v) => view(v === 'plan')} />
        <button className="tool" aria-pressed={!!drawing} onClick={() => (drawing ? drawn(null) : draw())}><DrawIcon /><span>Dibujar</span></button></header>
      {(error || (note && !guide)) && <p className="note" role="status">{error ? 'No se pudo cargar la ciudad. Recarga la página para intentarlo otra vez.' : note}</p>}
      <LayerStack label="Estilo del modelo" layers={LAYERS} value={look} onChange={setLook} />
      <div className="dock">{!p && <GrowBar n={a?.n ?? 0} mix={a?.mix ?? []} now={a?.floorsNow ?? 0} then={a?.floorsThen ?? 0} homes={a?.homes ?? 0} grown={grown} onHold={hold} onGo={(v) => time(v === 1)} />}<SunArc hour={hour} onChange={setHour} /></div>
    </main>
    <aside>
      {(p || !spot) && <Tabs<Lens | 'all'> label="Preguntas" value={p && whole ? 'all' : lens} tabs={p ? [{ id: 'all', name: 'Balance', icon: BalanceIcon }, ...TABS] : TABS} onChange={show} />}
      <div className="body" ref={panel} key={p ? 'try' : spot ? 'spot' : lens}>
        {p ? <TryPanel whole={whole} onOpen={show} lens={lens} p={p} effect={s!.effect} beside={beside!} route={route} rule={rule} stale={stale} editing={plan} onFloors={pull} onSettle={settle} onEdit={() => view(true)} onAgain={draw} onClose={leave} />
          : spot ? <PlacePanel b={spot.b} rule={rule} allowed={allowed} onTry={() => (spot.b ? place(spot.b) : draw())} onClose={leave} />
          : a && a.n > 0 ? <LensPanel lens={lens} allowed={allowed} look={L} a={a} at={over ?? under?.point ?? kept} kept={kept} onPoint={pointing.point} onKeep={pointing.keep} onStreet={(x, y) => s!.goTo(x, y)} /> : a && s?.ready ? <p>Aquí no tenemos zonificación. Busca una calle de San Isidro, Jesús María o Magdalena del Mar.</p> : null}
        {!spot && !p && <details><summary>Cómo se calcula</summary><p>Contamos los edificios a 400 m del centro de la vista. El promedio de pisos usa solo los de altura contada o estimada. Los números del plano son pisos; donde nadie los ha contado no ponemos ninguno. El sol se simula con cielo despejado el 21 de marzo. La altura permitida se aplica a la huella actual de cada edificio. Los edificios sin altura conocida se dibujan de dos pisos{a ? `: aquí son ${a.n - a.known} de ${a.n}` : ''}. Datos: IMP, OpenStreetMap, Overture Maps, 3D-GloBFP.</p><button className="again" onClick={() => setGuide(true)}>Ver la guía otra vez</button></details>}
      </div>
    </aside>
    {guide && !drawing && opened.current && <Guide steps={steps} end="Explorar" other="Dibujar un edificio" onOther={draw} onClose={endGuide} />}
  </div>;
}

const middle = (b: Building) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i]); x1 = Math.max(x1, b.r[i]); y0 = Math.min(y0, b.r[i + 1]); y1 = Math.max(y1, b.r[i + 1]); } return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }; };
/** The direction of a building's longest wall, in degrees. */
function longest(b: Building): number {
  let best = 0, a = 0;
  for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[(i + 2) % b.r.length] - b.r[i], dy = b.r[(i + 3) % b.r.length] - b.r[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; a = Math.atan2(dy, dx); } }
  return (a * 180) / Math.PI;
}
