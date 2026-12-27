// Alto: the neighbourhood in 3D. This file joins the scene to the panel and the controls.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { floorsOf } from '../city/figures.ts';
import { toMetres } from '../city/grid.ts';
import { inShape } from '../city/light.ts';
import { LOOKS, type Look } from '../city/looks.ts';
import { CityScene, type Lens } from '../city/scene/scene.ts';
import type { CitySource } from '../city/source.ts';
import { FLOOR, type Building } from '../city/types.ts';
import { floorsText, lookAround, LensPanel, PlacePanel, TryPanel } from './panels.tsx';
import { PLACES } from './places.ts';
import { Switch, Tabs } from './ui/controls.tsx';
import { GrowBar } from './ui/GrowBar.tsx';
import { HeightsIcon, ModelIcon, PlanIcon, StreetsIcon, SunIcon, ZoningIcon } from './ui/icons.tsx';
import { LayerStack, type Layer } from './ui/LayerStack.tsx';
import { Pin } from './ui/Pin.tsx';
import { Search, type Found } from './ui/Search.tsx';
import { SunArc } from './ui/SunArc.tsx';
import linea from './looks/linea.jpg';
import luna from './looks/luna.jpg';
import sol from './looks/sol.jpg';
import './preview.css';

const LAYERS: Layer<Look['id']>[] = [{ id: 'sol', name: 'Sol', picture: sol }, { id: 'luna', name: 'Luna', picture: luna }, { id: 'linea', name: 'Línea', picture: linea }];
const TABS: { id: Lens; name: string; icon: typeof SunIcon }[] = [{ id: 'none', name: 'Zonas', icon: ZoningIcon }, { id: 'height', name: 'Alturas', icon: HeightsIcon }, { id: 'sun', name: 'Luz', icon: SunIcon }, { id: 'streets', name: 'Calles', icon: StreetsIcon }];
interface Spot { x: number; y: number; b: Building | null }
const wide = () => innerWidth > 800;

export function Neighbourhood({ source }: { source: CitySource }) {
  const canvas = useRef<HTMLCanvasElement>(null), scene = useRef<CityScene | null>(null), pin = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(PLACES[0].n), [look, setLook] = useState<Look['id']>('sol'), /** 0 today, 1 all that zoning allows */ [grown, setGrown] = useState(0), [plan, setPlan] = useState(false), [lens, setLens] = useState<Lens>('none'), [hour, setHour] = useState(15.5);
  const [spot, setSpot] = useState<Spot | null>(null), [version, bump] = useState(0), [error, setError] = useState(false), [note, setNote] = useState('Toca cualquier edificio'), [stale, setStale] = useState(false);
  /** a searched house, until its tile has arrived */
  const looking = useRef<[number, number] | null>(null), held = useRef<{ x: number; y: number; z: () => number } | null>(null), settling = useRef(0);

  const allowed = grown > 0, s = scene.current, p = s?.proposal ?? null, L = LOOKS.find((l) => l.id === look)!;
  const choose = useCallback((q: Spot | null) => { scene.current?.select(q?.b ?? null); setSpot(q); if (q) setNote(''); panel.current?.scrollTo(0, 0); }, []);
  const tap = useRef<(u: number, v: number) => void>(() => {});
  tap.current = (u, v) => {
    const q = scene.current?.pick(u, v); if (!q) return;
    if (scene.current!.proposal) { propose(q.x, q.y, q.building, scene.current!.proposal.floors); return; }
    choose({ x: q.x, y: q.y, b: q.building });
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
      const h = held.current, o = pin.current; if (!h || !o) return;
      const [u, v] = c.project(h.x, h.y, h.z()); o.style.transform = `translate(${(u * el.clientWidth).toFixed(1)}px,${(v * el.clientHeight).toFixed(1)}px)`;
    };
    const inset = () => c.setInset(wide() ? 344 : 0); inset(); addEventListener('resize', inset);
    c.setLook('sol');
    source.index().then((ix) => (live ? c.start(...toMetres(ix, ...PLACES[0].at)) : undefined)).catch(() => live && setError(true));
    const start = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const click = (e: PointerEvent) => { if (e.button || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; const r = el.getBoundingClientRect(); tap.current((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    el.addEventListener('pointerdown', start); el.addEventListener('pointerup', click);
    return () => { live = false; clearTimeout(settling.current); removeEventListener('resize', inset); el.removeEventListener('pointerdown', start); el.removeEventListener('pointerup', click); c.dispose(); };
  }, [source, choose]);
  useEffect(() => { scene.current?.setLook(look); document.documentElement.dataset.look = look; }, [look]);
  useEffect(() => { scene.current?.setLens(lens); }, [lens]);
  useEffect(() => { scene.current?.setSun(3, 21, hour); }, [hour]);

  const time = (v: boolean) => { scene.current?.setTime(v); setGrown(v ? 1 : 0); }, hold = (v: number) => { scene.current?.hold(v); setGrown(v); };
  const view = (v: boolean) => { scene.current?.setPlan(v); setPlan(v); };
  const show = (l: Lens) => { setLens(l); if (l === 'streets' && !grown) time(true); };
  const settle = () => { clearTimeout(settling.current); if (!stale) return; const c = scene.current!; c.setProposal(c.proposal); setStale(false); };
  const pull = (floors: number) => { const c = scene.current!; if (!c.proposal || floors === c.proposal.floors) return; c.draft({ ...c.proposal, floors }); setStale(true); bump((v) => v + 1); clearTimeout(settling.current); settling.current = window.setTimeout(() => { c.setProposal(c.proposal); setStale(false); }, 220); };
  function propose(x: number, y: number, b: Building | null, floors?: number) {
    const c = scene.current!, fit = b ? lot(b) : { x, y, w: 18, d: 22, rot: 0 };
    scene.current!.select(null); time(false); setLens('sun'); setSpot({ x: fit.x, y: fit.y, b });
    c.setProposal({ ...fit, floors: Math.min(30, floors ?? c.ruleAt(fit.x, fit.y)?.tb ?? 8) }); panel.current?.scrollTo(0, 0);
  }
  const leave = () => { clearTimeout(settling.current); setStale(false); const c = scene.current!; if (c.proposal) { c.setProposal(null); setLens('none'); } choose(null); };
  const go = (f: Found, say?: string) => {
    if (!s?.index) return;
    const [x, y] = toMetres(s.index, f.lng, f.lat); leave(); setName(f.name); setNote(say ?? (f.house ? '' : 'Toca cualquier edificio'));
    looking.current = f.house ? [x, y] : null; s.goTo(x, y); s.onChange();
  };

  const a = useMemo(() => (s?.index ? lookAround(s) : null), [version, s]);
  const rule = spot && s?.index ? s.ruleAt(spot.x, spot.y) : null;
  held.current = p ? { x: p.x, y: p.y, z: () => scene.current!.proposal ? scene.current!.proposal.floors * FLOOR : 0 } : spot?.b ? { ...middle(spot.b), z: () => spot.b!.h + (spot.b!.allowed - spot.b!.h) * scene.current!.grown } : null;
  useEffect(() => { s?.onFrame(); });
  const perFloor = () => { const c = scene.current!, q = c.proposal!, H = canvas.current!.clientHeight; return ((c.project(q.x, q.y, 0)[1] - c.project(q.x, q.y, 10 * FLOOR)[1]) * H) / 10; };

  return <div className="alto" onKeyDown={(e) => { if (e.key === 'Escape' && (spot || p) && !(e.target as HTMLElement).closest('.search,.stack')) leave(); }}>
    <main>
      <canvas ref={canvas} tabIndex={0} aria-label="Modelo 3D del barrio. En 3D, arrastra para girar y usa el clic derecho para mover. En plano, arrastra para mover. Rueda para acercar. Toca un edificio, o pulsa Entrar para elegir el del centro." onKeyDown={(e) => { if (e.key === 'Enter') { const c = scene.current!; tap.current(...c.project(c.controls.target.x, c.controls.target.y, 0)); } }} />
      {held.current && <Pin ref={pin} text={floorsText(p ? p.floors : floorsOf(spot!.b!.h + (spot!.b!.allowed - spot!.b!.h) * grown))} {...(p ? { floors: p.floors, perFloor, onPull: pull, onSettle: settle } : {})} />}
      <header><h1>Alto</h1><Search load={() => source.streets()} places={PLACES} value={name} onFound={go} />
        <Switch label="Vista" value={plan ? 'plan' : 'model'} options={[{ id: 'model', name: '3D', icon: ModelIcon }, { id: 'plan', name: 'Plano', icon: PlanIcon }]} onChange={(v) => view(v === 'plan')} /></header>
      {(error || note) && <p className="note" role="status">{error ? 'No se pudo cargar la ciudad. Recarga la página para intentarlo otra vez.' : note}</p>}
      <LayerStack label="Estilo del modelo" layers={LAYERS} value={look} onChange={setLook} />
      <div className="dock"><GrowBar mix={a?.mix ?? []} now={a?.floorsNow ?? 0} then={a?.floorsThen ?? 0} homes={a?.homes ?? 0} grown={grown} onHold={hold} onGo={(v) => time(v === 1)} /><SunArc hour={hour} onChange={setHour} /></div>
    </main>
    <aside>
      {!spot && <Tabs label="Preguntas" value={lens} tabs={TABS} onChange={show} />}
      <div className="body" ref={panel} key={p ? 'try' : spot ? 'spot' : lens}>
        {p ? <TryPanel p={p} effect={s!.effect} rule={rule} stale={stale} onFloors={pull} onSettle={settle} onClose={leave} />
          : spot ? <PlacePanel b={spot.b} rule={rule} onTry={() => propose(spot.x, spot.y, spot.b)} onClose={leave} />
          : a && a.n > 0 ? <LensPanel lens={lens} allowed={allowed} look={L} a={a} onStreet={(x, y) => s!.goTo(x, y)} /> : a && s?.ready ? <p>Aquí no tenemos zonificación. Busca una calle de San Isidro, Jesús María o Magdalena del Mar.</p> : null}
        {!spot && <details><summary>Cómo se calcula</summary><p>Contamos los edificios a 400 m del centro de la vista. El promedio de pisos usa solo los de altura contada o estimada. Los números del plano son pisos; donde nadie los ha contado no ponemos ninguno. El sol se simula con cielo despejado el 21 de marzo. La altura permitida se aplica a la huella actual de cada edificio. Los edificios sin altura conocida se dibujan de dos pisos{a ? `: aquí son ${a.n - a.known} de ${a.n}` : ''}. Datos: IMP, OpenStreetMap, Overture Maps, 3D-GloBFP.</p></details>}
      </div>
    </aside>
  </div>;
}

const middle = (b: Building) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i]); x1 = Math.max(x1, b.r[i]); y0 = Math.min(y0, b.r[i + 1]); y1 = Math.max(y1, b.r[i + 1]); } return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }; };
/** The rectangle a building stands on, along its longest wall: where another one would go. */
function lot(b: Building): { x: number; y: number; w: number; d: number; rot: number } {
  const rot = turn(b), c = Math.cos((rot * Math.PI) / 180), k = Math.sin((rot * Math.PI) / 180); let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i < b.r.length; i += 2) { const u = b.r[i] * c + b.r[i + 1] * k, v = -b.r[i] * k + b.r[i + 1] * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const u = (u0 + u1) / 2, v = (v0 + v1) / 2, size = (m: number) => Math.max(8, Math.min(60, m));
  return { x: u * c - v * k, y: u * k + v * c, w: size(u1 - u0), d: size(v1 - v0), rot };
}
function turn(b: Building): number {
  let best = 0, a = 0;
  for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[(i + 2) % b.r.length] - b.r[i], dy = b.r[(i + 3) % b.r.length] - b.r[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; a = Math.atan2(dy, dx); } }
  return (a * 180) / Math.PI;
}
