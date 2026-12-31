// Alto: the neighbourhood in 3D. This file joins the scene to the panel and the controls.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { lookAround } from '../city/around.ts';
import { blockAt, buildingsOn, ruleOf } from '../city/block.ts';
import { recount, type Counts } from '../city/counts.ts';
import { besides, footprintArea, groupOf, moved, proposalOn, rectangle, ruleOn, shadesOn, type Proposal, type Shade } from '../city/facts.ts';
import { floorsOf } from '../city/figures.ts';
import { SMALLEST_LOT, toLngLat, toMetres } from '../city/grid.ts';
import { homesAdded } from '../city/flow.ts';
import { inShape } from '../city/light.ts';
import { seasonOf, type Season } from '../city/season.ts';
import { sharedAround, type Services } from '../city/services.ts';
import { judge, lawAt, loadBooks, soilAt, type Books } from './law.ts';
import { SharedPanel } from './SharedPanel.tsx';
import { Compass, SCALE } from './ui/Compass.tsx';
import { COVERED, PLACES } from '../city/lima.ts';
import { LOOKS, type Family, type Look } from '../city/looks.ts';
import { shortName, type Box } from '../city/names.ts';
import { darkToday, versus } from '../city/rule.ts';
import { CityScene, type Focus, type Lens } from '../city/scene/scene.ts';
import type { CitySource } from '../city/source.ts';
import { FLOOR, How, type Building, type Shape, type Tile } from '../city/types.ts';
import { PlacePanel, RulePanel, TryPanel } from './BuildingPanels.tsx';
import { ChangePanel } from './ChangePanel.tsx';
import { changeName, loadChanges, metresTo, middleOf, type Change } from './changes.ts';
import { CountPanel } from './CountPanel.tsx';
import { describe } from './describe.ts';
import { LensPanel } from './LensPanel.tsx';
import { asksFor, isScene, MOST, read, write, type At, type Scenario } from './link.ts';
import { Sheet, type Summary } from './Sheet.tsx';
import { summaryOf } from './summary.ts';
import { Switch, Tabs } from './ui/controls.tsx';
import { GrowBar } from './ui/GrowBar.tsx';
import { Guide, once, type Step } from './ui/Guide.tsx';
import { BalanceIcon, DrawIcon, ParkIcon, HeightsIcon, ModelIcon, PlanIcon, StreetsIcon, SunIcon, ZoningIcon } from './ui/icons.tsx';
import { LayerStack, type Layer } from './ui/LayerStack.tsx';
import { Outline } from './ui/Outline.tsx';
import { Pin } from './ui/Pin.tsx';
import { DrawLine, EditLine, type Stage } from './ui/Polyline.tsx';
import { Search, type Found } from './ui/Search.tsx';
import { ShareMenu } from './ui/ShareMenu.tsx';
import { SunArc } from './ui/SunArc.tsx';
import { Tag } from './ui/Tag.tsx';
import { usePointing, type Point } from './usePointing.ts';
import { floorsText, hoursText, list, num, zoneText } from './words.ts';
import linea from './looks/linea.jpg';
import luna from './looks/luna.jpg';
import sol from './looks/sol.jpg';
import './preview.css';

const LAYERS: Layer<Look['id']>[] = [{ id: 'sol', name: 'Sol', picture: sol }, { id: 'luna', name: 'Luna', picture: luna }, { id: 'linea', name: 'Línea', picture: linea }];
const TABS: { id: Lens; name: string; icon: typeof SunIcon }[] = [{ id: 'none', name: 'Zonas', icon: ZoningIcon }, { id: 'height', name: 'Alturas', icon: HeightsIcon }, { id: 'sun', name: 'Luz', icon: SunIcon }, { id: 'streets', name: 'Calles', icon: StreetsIcon }, { id: 'services', name: 'Entorno', icon: ParkIcon }];
const VISIT = once('alto.guia.2');
interface Spot { x: number; y: number; b: Building | null }
/** m²: from a shed to a whole block */
const LIMITS = { min: 20, max: 8000 };
const wide = () => innerWidth > 800;

export function Neighbourhood({ source, counts }: { source: CitySource; counts: Counts }) {
  /** what the link that opened the page asks for; done once its tiles are here */
  const link = useRef<Scenario>(null!); link.current ??= read(location.search); const L0 = link.current;
  const main = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), names = useRef<HTMLCanvasElement>(null), scene = useRef<CityScene | null>(null), pin = useRef<HTMLDivElement>(null), panel = useRef<HTMLDivElement>(null), reach = useRef<HTMLDivElement>(null), followers = useRef(new Set<() => void>());
  const [name, setName] = useState(L0.name ?? (isScene(L0) ? 'Este lugar' : PLACES[0].n)), [look, setLook] = useState<Look['id']>(L0.look ?? 'sol'), /** 0 today, 1 all that zoning allows */ [grown, setGrown] = useState(0), [plan, setPlan] = useState(false), [lens, setLens] = useState<Lens>(L0.lens ?? 'none'), /** a new building opens on all its readings together */ [whole, setWhole] = useState(true), [guide, setGuide] = useState(() => !VISIT.seen() && !asksFor(L0)), [hour, setHour] = useState(L0.hour ?? 15.5), [season, setSeason] = useState<Season>(L0.season ?? 'mar'), [books, setBooks] = useState<Books | null>(null), [bookless, setBookless] = useState(false), /** the list of changes did not arrive */ lostList = useRef(false), [services, setServices] = useState<Services | null>(null), compass = useRef<HTMLDivElement>(null);
  const /** a published change being read */ [change, setChange] = useState<Change | null>(null), [counting, setCounting] = useState(false), [paper, setPaper] = useState<{ s: Summary; picture: string; url: string } | null>(null), [changes, setChanges] = useState<Change[]>([]), [shades, setShades] = useState<{ b: Building; list: Shade[]; season: Season } | null>(null);
  /** a point inside each block under the rule being tried */ const blocks = useRef<{ at: [number, number]; list: Building[] }[]>([]);
  const [spot, setSpot] = useState<Spot | null>(null), [version, bump] = useState(0), [error, setError] = useState(false), [note, setNote] = useState('Toca cualquier edificio'), [stale, setStale] = useState(false), /** drawing an outline, and whether to go back to 3D after it */ [drawing, setDrawing] = useState<{ back: boolean } | null>(null);
  const pointing = usePointing(), { over, under, kept } = pointing;
  /** a searched house, until its tile has arrived */
  const looking = useRef<[number, number] | null>(null), held = useRef<{ x: number; y: number; z: () => number } | null>(null), settling = useRef(0);

  const allowed = grown > 0, s = scene.current, p = s?.proposal ?? null, L = LOOKS.find((l) => l.id === look)!;
  const choose = useCallback((q: Spot | null) => { scene.current?.select(q?.b ?? null); if (scene.current) scene.current.anchor = q ? [q.x, q.y] : null; setSpot(q); setCounting(false); if (q) setNote(''); panel.current?.scrollTo(0, 0); }, []);
  const tap = useRef<(u: number, v: number) => void>(() => {});
  tap.current = (u, v) => {
    const mine = scene.current?.proposal; if (drawing) return;
    const q = scene.current?.pick(u, v); if (!q) return;
    if (mine && !mine.block) { const b = q.building, c = scene.current!; if (b) { const h = c.lossOf(b); setNote(c.effect?.replaced.has(c.near().indexOf(b)) ? 'Este edificio sería reemplazado' : h ? `Ese vecino perdería ${hoursText(h)} de sol en su peor pared, el ${seasonOf(season).text}` : `Ese vecino no perdería 1 h de sol el ${seasonOf(season).text}`); } return; }
    if (mine) return toggle(q.x, q.y);
    choose({ x: q.x, y: q.y, b: q.building });
  };

  /** Tell the model where the controls are, so no street name is written under them. */
  const cover = useRef(() => {});
  cover.current = () => {
    const el = canvas.current!, o = el.getBoundingClientRect();
    scene.current?.setCovered([...el.parentElement!.parentElement!.querySelectorAll('main>header>*,.dock>*,.stack *,.compass,.note,aside')].map((q) => q.getBoundingClientRect()).filter((r) => r.width).map((r) => [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top].map(Math.round) as Box));
  };
  /** What stands under the mouse, in the words of the open layer, and what a click there would do. */
  const sweep = useRef<(u: number, v: number) => void>(() => {});
  sweep.current = (u, v) => {
    const c = scene.current; if (!c?.index || drawing || (c.proposal && !c.proposal.block) || spot) return pointing.sweep(null);
    const q = c.pick(u, v), b = q?.building ?? null; if (!q) return pointing.sweep(null);
    if (c.proposal) { const z = c.ruleAt(q.x, q.y); return pointing.sweep(z ? { point: null, title: zoneText(z), b: null, hint: b && c.proposal.block!.includes(b) ? 'Clic para quitar esta manzana' : 'Clic para sumar esta manzana' } : null); }
    pointing.sweep({ ...describe(lens, allowed, b, b ? b.zone : c.ruleAt(q.x, q.y)?.z, lens === 'streets' && !b ? c.streetAt(q.x, q.y) : null, busy), b, hint: b ? 'Clic para ver este edificio' : 'Clic para ver este lugar' });
  };

  useEffect(() => {
    let live = true, queued = 0, down = { x: 0, y: 0 };
    const el = canvas.current!, c = new CityScene(el, source, wide() ? { shadow: 4096 } : { shadow: 2048, share: 0.75 });
    scene.current = c; (window as any).city = c;
    source.services().then((v) => { if (live) { setServices(v); c.setServices(v); } }).catch(() => {});   // without it the view only loses its schools and the sea
    c.onChange = () => {
      const w = looking.current;
      if (w) { const b = c.near().find((k) => inShape(k, ...w)); if (b) { looking.current = null; choose({ x: w[0], y: w[1], b }); } else if (c.ready) { looking.current = null; setNote('Estás en tu calle. Toca tu edificio.'); } }
      if (c.ready) arrive.current();
      cancelAnimationFrame(queued); queued = requestAnimationFrame(() => live && bump((v) => v + 1));
    };
    c.onFrame = () => {
      document.documentElement.style.setProperty('--g', c.grown.toFixed(3));
      const put = (o: HTMLElement | null, at: [number, number, number] | null) => { if (!o) return; o.hidden = !at; if (at) { const [u, v] = c.project(...at); o.style.transform = `translate(${(u * el.clientWidth).toFixed(1)}px,${(v * el.clientHeight).toFixed(1)}px)`; } };
      const k = compass.current; if (k) { const t = c.controls.target, r = c.controls.getAzimuthalAngle(), [u0, v0] = c.project(t.x, t.y, 0), [u1, v1] = c.project(t.x + Math.cos(r) * SCALE, t.y + Math.sin(r) * SCALE, 0); k.style.setProperty('--turn', `${r}rad`); k.style.setProperty('--flat', Math.max(0.45, Math.cos(c.controls.getPolarAngle())).toFixed(3)); k.style.setProperty('--scale', `${Math.hypot((u1 - u0) * el.clientWidth, (v1 - v0) * el.clientHeight).toFixed(1)}px`); }
      const h = held.current; put(pin.current, h && [h.x, h.y, h.z()]);
      // the circle's label sits on its near side, or on the first side that the controls leave free
      const free = (q: [number, number] | null) => { if (!q) return false; const [u, v] = c.project(...q, 0), x = u * el.clientWidth, y = v * el.clientHeight; return x > 90 && x < el.clientWidth - (wide() ? 400 : 90) && y > (wide() ? 80 : 120) && y < el.clientHeight - (wide() ? 130 : 100); };
      const q = [0, -0.8, 0.8, -1.6, 1.6, Math.PI].map((t) => c.ringAt(t)).find(free); put(reach.current, q ? [...q, 0] : null);
      for (const f of followers.current) f();
    };
    const inset = () => { c.setInset(wide() ? 304 : 0); cover.current(); }; c.setNames(names.current!); inset(); addEventListener('resize', inset);
    c.setLook(look);
    source.index().then(async (ix) => {
      const l = link.current, news = await loadChanges().catch(() => { lostList.current = true; return []; }); if (!live) return; setChanges(news);
      const ch = news.find((k) => k.id === l.change), r = l.rule?.blocks[0], at: At = l.view?.at ?? l.place ?? l.drawn?.at ?? r ?? (ch ? middleOf(ch) : PLACES[0].at);
      if (l.name || !isScene(l)) named.current = toMetres(ix, ...(l.place ?? at));
      const far = l.place ?? l.drawn?.at ?? r; if (far) c.anchor = toMetres(ix, ...far);
      await c.start(...toMetres(ix, ...at)); if (!live) return;
      if (l.view) c.standAt(...toMetres(ix, ...at), l.view.distance, l.view.tilt, l.view.turn);
      if (l.grown) hold(l.grown);
    }).catch(() => live && setError(true));
    const start = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const click = (e: PointerEvent) => { if (e.button || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) return; const r = el.getBoundingClientRect(); tap.current((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
    // at most one look under the mouse every 40 ms, always ending where it stopped; none while it drags
    let waiting = 0, at = [0, 0]; const move = (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; if (e.buttons) return out(); const r = el.getBoundingClientRect(); at = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; waiting ||= window.setTimeout(() => { waiting = 0; sweep.current(at[0], at[1]); }, 40); }, out = () => { clearTimeout(waiting); waiting = 0; pointing.sweep(null); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out);
    el.addEventListener('pointerdown', start); el.addEventListener('pointerup', click);
    return () => { live = false; clearTimeout(settling.current); clearTimeout(waiting); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); removeEventListener('resize', inset); el.removeEventListener('pointerdown', start); el.removeEventListener('pointerup', click); c.dispose(); };
  }, [source, choose]);
  /** The rest of the link, once the city it speaks of is on screen. */
  const arrive = useRef(() => {});
  arrive.current = () => {
    const l = link.current, c = scene.current!; if (!l || done.current) return; done.current = true;
    const at = (p: At) => toMetres(c.index, ...p), ch = changes.find((k) => k.id === l.change) ?? null;
    if (ch) { setChange(ch); setNote(''); }
    if (l.change && !ch) setNote(lostList.current ? 'No se pudo cargar ese cambio. Recarga la página.' : 'No encontramos ese cambio de zonificación.');
    if (l.rule) tryRule(l.rule.blocks.map(at), l.rule.floors);
    else if (l.drawn) { const [x, y] = at(l.drawn.at), r = l.drawn.ring; place({ r: [x, y, ...r.map((v, i) => v / 10 + (i % 2 ? y : x))] }, l.drawn.floors); }
    else if (ch && l.example) example(ch);
    else if (l.place) { const [x, y] = at(l.place), b = c.near().find((k) => inShape(k, x, y)) ?? closest(c.near(), x, y, 25); if (b && l.floors) { place(b, l.floors); onto.current = [x, y]; } else { choose({ x, y, b }); if (l.floors) setNote('Aquí no hay un edificio en nuestros datos. Puedes dibujarlo.'); } }
    if (!l.name && isScene(l)) setName(street());
    if (l.lens && (c.proposal || l.lens !== 'none')) show(l.lens);
    if (l.plan) view(true);
    if (l.clipped) setNote(`Probamos hasta ${MOST} pisos`);
  };
  const done = useRef(!isScene(L0) && !L0.lens && !L0.plan);
  useEffect(() => { scene.current?.setLook(look); document.documentElement.dataset.look = look; }, [look]);
  useEffect(() => { scene.current?.setLens(lens); }, [lens]);
  useEffect(pointing.clear, [lens, spot, drawing, s?.proposal]);
  useEffect(() => {
    const c = scene.current; if (!c) return;
    const lit = over ?? kept, row = lit && 'row' in lit ? lit.row : null;
    const f: Focus | null = row === null ? null : spot ? { kind: 'marked' } : lens === 'none' ? { kind: 'family', id: row as Family } : lens === 'height' ? { kind: 'class', id: +row } : lens === 'streets' ? { kind: 'street', id: row } : null;
    c.focus(f); if (!c.proposal) { const at = over && 'b' in over ? over.b : spot ? shadeAt(over ?? kept)?.b ?? spot.b : under?.b ?? null; c.select(at); }
  }, [over, kept, under]);
  useEffect(() => { const d = seasonOf(season); scene.current?.setSun(d.month, d.day, hour); }, [hour, season]);
  /** The neighbour a row of the panel stands for. */
  function shadeAt(q: Point | null) { return q && 'row' in q ? shades?.list[+q.row] : undefined; }
  // who would take its sun: worked out after the panel has opened, and only when somebody looks at what may come
  useEffect(() => {
    const b = spot?.b; if (!b || !grown || (shades?.b === b && shades.season === season)) return;
    const id = setTimeout(() => setShades({ b, season, list: shadesOn(b, scene.current!.near(), 3, scene.current!.day) }), 60); return () => clearTimeout(id);
  }, [spot, grown > 0, shades, season]);

  const time = (v: boolean) => { scene.current?.setTime(v); setGrown(v ? 1 : 0); }, hold = (v: number) => { scene.current?.hold(v); setGrown(v); };
  const view = (v: boolean) => { scene.current?.setPlan(v); setPlan(v); };
  const show = (l: Lens | 'all') => { setWhole(l === 'all'); if (l === 'all') { setLens('sun'); return; } setLens(l); };
  const settle = () => { clearTimeout(settling.current); if (!stale) return; const c = scene.current!; c.setProposal(c.proposal); setStale(false); };
  /** The building follows the hand at once; what it does to the others is measured when the hand rests. */
  const reform = (q: Proposal) => { const c = scene.current!; c.draft(q); setStale(true); bump((v) => v + 1); clearTimeout(settling.current); settling.current = window.setTimeout(() => { c.setProposal(c.proposal); setStale(false); }, 220); };
  const pull = (floors: number) => { const q = scene.current!.proposal; if (q && floors !== q.floors) reform({ ...q, floors }); };
  const reshape = (s: Shape) => { onto.current = null; reform(proposalOn(s, scene.current!.proposal!.floors)); };
  /** where the building stands that a proposal copies, until its shape changes: a link then says only that */
  const onto = useRef<[number, number] | null>(null);
  /** Put something in the model that is not there, and open on all it does. */
  const propose = (q: Proposal) => { const c = scene.current!; onto.current = null; c.select(null); setSpot(null); setCounting(false); setNote(''); time(false); setLens('sun'); setWhole(true); c.setProposal(q); panel.current?.scrollTo(0, 0); return q; };
  const place = (s: Shape, floors?: number) => { const q = proposalOn(s, 8); q.floors = Math.min(MOST, floors ?? scene.current!.ruleAt(...scene.current!.under(q))?.tb ?? 8); return propose(q); };
  /** Another rule on the blocks at these points. A block nobody has built on has nothing to show. */
  const tryRule = (at: [number, number][], floors?: number) => {
    const c = scene.current!, found: typeof blocks.current = [], tiles = c.loaded();
    for (const q of at) { if (found.some((k) => k.at === q)) continue; const own = buildingsOn(tiles, blockAt(tiles, c.index.size, ...q)).filter((b) => b.area > SMALLEST_LOT && !found.some((k) => k.list.includes(b))); if (own.length) found.push({ at: q, list: own }); }
    if (!found.length) { setNote('Aquí no hay edificios con zonificación.'); return false; }
    const all = found.flatMap((k) => k.list), now = ruleOf(all); blocks.current = found; propose(ruleOn(all, floors ?? Math.min(MOST, now ? now + 4 : 8))); return true;
  };
  const toggle = (x: number, y: number) => {
    const c = scene.current!, q = c.proposal!, own = buildingsOn(c.loaded(), blockAt(c.loaded(), c.index.size, x, y)), had = blocks.current.find((k) => own.some((b) => k.list.includes(b))), rest = blocks.current.filter((k) => k !== had).map((k) => k.at);
    if (had && !rest.length) return setNote('Es la única manzana elegida. Ciérrala con la X.');
    if (!had && blocks.current.length >= 12) return setNote('Hasta 12 manzanas a la vez.');
    const keep = { whole, lens }; if (tryRule(had ? rest : [...rest, [x, y]], q.floors)) { setWhole(keep.whole); setLens(keep.lens); }
  };
  /** What a change is said to allow, as plain volumes. */
  const example = (c: Change) => { const e = c.note?.ejemplo, k = scene.current!; if (!e) return; propose(groupOf(e.torres.map(([lng, lat, w, d, turn]) => ({ r: rectangle(...toMetres(k.index, lng, lat), w, d, turn) })), e.pisos)); setWhole(false); };
  const close = () => { clearTimeout(settling.current); setStale(false); const c = scene.current!; if (c.proposal) { c.setProposal(null); blocks.current = []; if (whole || p?.parts) setLens('none'); } choose(null); };
  /** Back to the neighbourhood from anywhere. `close` goes back one level: from an example to the change it belongs to. */
  const leave = () => { scene.current!.anchor = null; close(); setChange(null); };
  const back = () => { if (counting) setCounting(false); else if (spot || scene.current!.proposal) close(); else leave(); };
  const escape = useRef(back); escape.current = () => { if (guide) { if (!drawing) endGuide(); } else if (!drawing && (spot || p || change)) back(); else pointing.clear(); };
  useEffect(() => { const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !(e.target as HTMLElement).closest?.('.search,.stack')) escape.current(); }; addEventListener('keydown', key); return () => removeEventListener('keydown', key); }, []);
  /** Leave the page as a newcomer would find it: today, no building, the first question. */
  const reset = () => { leave(); setLens('none'); time(false); };
  const endGuide = () => { VISIT.keep(); setGuide(false); reset(); };
  /** A building near the middle that could be another one, for the guide to try. */
  const sample = () => {
    if (!s) return; const c = s.controls.target; let best: Building | null = null, d = 450;
    for (const b of s.near()) { const m = middle(b), l = Math.hypot(m.x - c.x, m.y - c.y); if (l < d && b.area > 250 && b.area < 900 && b.allowed > b.h + 6 && homesAdded(b) > 0) { d = l; best = b; } }
    if (best) { const m = middle(best); place(best); s.turn(0.15, [m.x, m.y]); }
  };
  const steps: Step[] = [
    { title: 'Así es el barrio hoy', text: `${matchMedia('(pointer:coarse)').matches ? 'Gíralo con un dedo y acércate con dos.' : 'Arrastra para girarlo y usa la rueda para acercarte.'} Toca un edificio para ver cuántos pisos tiene y cuántos permite la zona.`, enter: () => { reset(); s?.turn(0.5); } },
    { title: 'Así podría crecer', text: 'En dorado, lo que la zonificación deja construir. Mueve la barra para ir de hoy a lo permitido.', target: '.grow', clear: true, enter: () => { choose(null); time(true); } },
    { title: 'Míralo por capas', text: 'Con la barra en hoy describen el presente. Al moverla, dicen qué cambiaría.', target: 'aside', clear: true, enter: () => choose(null), parts: [
      { name: 'Zonas', text: 'qué se puede construir', show: () => show('none') }, { name: 'Alturas', text: 'qué tan alto sería', show: () => show('height') },
      { name: 'Luz', text: 'quién perdería sol', show: () => show('sun') }, { name: 'Calles', text: 'cuáles se llenarían primero', show: () => show('streets') }, { name: 'Entorno', text: 'parques, colegios y suelo', show: () => show('services') }] },
    { title: '¿Y si se construye esto?', text: 'Un edificio de ejemplo. El balance resume cómo le cae al barrio: más lleno es mejor. La i explica cada puntaje.', target: 'aside', clear: true, enter: sample },
    { title: 'Ahora explora', text: 'Busca tu calle y mira qué puede cambiar. También puedes dibujar un edificio y ver su impacto hipotético.', target: '.search', enter: reset },
  ];
  const draw = () => { if (guide) { VISIT.keep(); setGuide(false); } leave(); setNote(''); time(false); setDrawing({ back: !plan }); view(true); };
  const drawn = (r: number[] | null) => { const q = r && place({ r }); if (drawing?.back) { scene.current?.setPlan(false, q ? [q.x, q.y] : undefined); setPlan(false); } setDrawing(null); if (!q) setNote('Toca cualquier edificio'); };
  const stage = useMemo<Stage>(() => ({ surface: canvas, ground: (u, v) => scene.current!.ground(u, v), screen: (x, y) => scene.current!.project(x, y, 0), follow: (f) => { followers.current.add(f); return () => void followers.current.delete(f); } }), []);
  /** A first side leans to the walls around it. */
  const grain = useCallback((x: number, y: number) => { let best: Building | null = null, d = 60; for (const b of scene.current!.near()) { const l = Math.hypot(b.r[0] - x, b.r[1] - y); if (b.area > 40 && l < d) { d = l; best = b; } } return best ? longest(best) : undefined; }, []);
  const go = (f: Found, say?: string) => {
    if (!s?.index) return;
    const [x, y] = toMetres(s.index, f.lng, f.lat); setDrawing(null); leave(); setChange(null); setName(f.name); setNote(say ?? (f.house ? '' : 'Toca cualquier edificio'));
    named.current = [x, y]; looking.current = f.house ? [x, y] : null; s.sought = f.name.replace(/ \d+$/, ''); s.goTo(x, y); s.retry(); s.onChange();
  };

  const a = useMemo(() => (s?.index ? lookAround(s.loaded(), s.controls.target.x, s.controls.target.y) : null), [version, s]), /** tiles that did not arrive: no figure is right without them */ missing = s?.index ? s.missing : 0, busy = a ? (allowed ? a.streets.added : a.streets.today) : [];
  /** The guide waits for the first view, then stays through every later load. */
  const opened = useRef(false); if (a && s?.ready) opened.current = true;
  const here = p ?? spot, /** a point on the pavement speaks for the building it chose */ ground = here && s?.index ? (p ? { x: s.under(p)[0], y: s.under(p)[1] } : s.ruleAt(here.x, here.y) || !spot?.b ? here : middle(spot.b)) : null, rule = ground ? s!.ruleAt(ground.x, ground.y) : null;
  const readBooks = () => { setBookless(false); loadBooks().then(setBooks).catch(() => setBookless(true)); }, readServices = () => source.services().then((v) => { setServices(v); scene.current?.setServices(v); }).catch(() => {});
  useEffect(() => { if (!books && (here || lens === 'services')) readBooks(); }, [books, !!here, lens]);
  const law = useMemo(() => (books && ground && rule && !rule.x && COVERED.includes(rule.d) ? lawAt(books, toLngLat(s!.index, ground.x, ground.y), rule.tb) : null), [books, ground?.x, ground?.y, rule?.z, rule?.tb]);
  const full = !!rule && !rule.x && COVERED.includes(rule.d), lost = full && bookless && !books ? readBooks : null, reading = full && !books && !bookless;
  /** a published change on the land that was chosen */
  const changed = useMemo(() => { if (!ground || !s?.index) return null; const at = toLngLat(s.index, ground.x, ground.y); return changes.find((c) => c.rings.some((r) => inShape({ r: r.flat() }, at[0], at[1]))) ?? null; }, [ground?.x, ground?.y, changes]);
  const j = books && law && p && !p.block && !p.parts ? judge(books, law, p.floors, footprintArea(p)) : null;
  const shared = useMemo(() => (lens === 'services' && !p && s?.index && a ? sharedAround(s.loaded(), a.list, s.index.people ?? 2, services, s.controls.target.x, s.controls.target.y) : null), [lens, p, a, services, s]);
  const soil = useMemo(() => (lens === 'services' && !p && books && s?.index ? soilAt(books, toLngLat(s.index, s.controls.target.x, s.controls.target.y)) : null), [lens, p, books, a, s]);
  /** Today's rule on the chosen blocks: worked out once per choice, not per floor. */
  const dark = useMemo(() => (p?.block ? darkToday(p, s!.near(), s!.day) : 0), [p?.block, version, season]), compared = p?.block && s!.effect ? versus(p, s!.effect, dark) : null;
  const beside = useMemo(() => p && besides(p, s!.near(), s!.effect?.replaced), [p, s, version]), route = p && lens === 'streets' ? s!.route : null;
  const ringText = !p ? '' : lens === 'sun' ? `Pierden 1 h de sol hasta ${Math.round(s!.effect?.reach ?? 0)} m` : lens === 'height' ? 'Vecinos a 100 m' : route ? `${Math.round(route.metres)} m hasta ${route.avenue ? shortName(route.avenue) : 'la avenida'}` : '';
  held.current = p ? { x: p.x, y: p.y, z: () => scene.current!.proposal ? scene.current!.proposal.floors * FLOOR : 0 } : spot?.b ? { ...middle(spot.b), z: () => spot.b!.h + (spot.b!.allowed - spot.b!.h) * scene.current!.grown } : spot ? { x: spot.x, y: spot.y, z: () => 0 } : null;
  useEffect(() => { cover.current(); s?.onFrame(); });
  /** Where this is, in words: the street of what is chosen, or the name that was searched while it is still in view. */
  const named = useRef<[number, number] | null>(null);
  function street(full = false): string {
    const c = scene.current!, t = c.controls.target, o = c.proposal ?? spot, [x, y] = o ? [o.x, o.y] : [t.x, t.y], n = c.streetAt(x, y, 90), d = full ? c.ruleAt(x, y)?.d ?? lookAroundDistrict(c.loaded(), x, y) : undefined;
    const base = named.current && Math.hypot(named.current[0] - x, named.current[1] - y) < (o ? 25 : 300) ? name : n ? shortName(n) : 'Este lugar'; return d && !base.includes(d) ? `${base}, ${d}` : base;
  }
  /** The scene as a link says it. */
  const scenario = (): Scenario => {
    const c = scene.current!, at = (x: number, y: number) => toLngLat(c.index, x, y) as At, e = c.stand, q = c.proposal, o: Scenario = { view: { at: at(e.x, e.y), distance: e.distance, tilt: e.tilt, turn: e.turn }, lens: q && whole ? undefined : lens, grown, hour, season, look, plan, name: street() };
    if (change) { o.change = change.id; if (q?.parts) o.example = true; }
    if (q?.block) o.rule = { floors: q.floors, blocks: blocks.current.map((k) => at(...k.at)) };
    else if (q && onto.current) { o.place = at(...onto.current); o.floors = q.floors; }
    else if (q && !q.parts) { const [x, y] = q.r; o.drawn = { floors: q.floors, at: at(x, y), ring: q.r.slice(2).map((v, i) => Math.round((v - (i % 2 ? y : x)) * 10)) }; }
    else if (spot) o.place = at(spot.x, spot.y);
    return o;
  };
  // the address follows what is on screen, so reloading or copying it from the bar brings the same scene back
  const first = useRef<string | null>(null);
  useEffect(() => {
    if (!s?.index || !s.ready || guide || drawing || !done.current || (lostList.current && L0.change)) return;
    const id = setTimeout(() => { const q = write(scenario()); first.current ??= asksFor(L0) ? '' : q; history.replaceState(null, '', q === first.current ? location.pathname : `?${q}`); }, 500); return () => clearTimeout(id);
  });
  const address = () => `${location.origin}${location.pathname}?${write(scenario())}`;
  const [said, setSaid] = useState(''), hush = useRef(0), tell = (t: string) => { setSaid(t); clearTimeout(hush.current); hush.current = window.setTimeout(() => setSaid(''), 2600); };
  const copy = async (url = address()) => {
    try { if (matchMedia('(pointer:coarse)').matches && navigator.share) { await navigator.share({ title: `Alto: ${street()}`, url }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); tell('Enlace copiado'); } catch { history.replaceState(null, '', url); tell('Copia el enlace desde la barra de tu navegador'); }
  };
  const sheet = () => { const c = scene.current!; settle(); if (!a) return; setPaper({ s: summaryOf({ place: street(true), around: a, allowed, grown, rule, spot, shades: shades?.b === spot?.b ? shades?.list ?? null : null, p, effect: c.effect, law, j, day: seasonOf(season).text, street: spot?.b ? null : c.streetAt(here?.x ?? 0, here?.y ?? 0, 20), beside, versus: compared, blocks: blocks.current.length, change: change ?? changed, look: L }), picture: c.picture(names.current), url: address() }); };
  /** The next building worth counting: something tall that has a photo, the closest first. */
  const waiting = () => { const c = scene.current!, from = spot ?? c.controls.target; let best: Building | null = null, d = Infinity; for (const b of c.near()) if (b !== spot?.b && b.osm && b.photo && b.how !== How.counted && !skipped.current.has(b.osm)) { const m = middle(b), l = Math.hypot(m.x - from.x, m.y - from.y) * (b.first ? 1 : 4); if (l < d) { d = l; best = b; } } return best; };
  const skipped = useRef(new Set<number>());
  const countNext = () => { if (spot?.b?.osm) skipped.current.add(spot.b.osm); const b = waiting(); if (!b) { setCounting(false); setNote('Aquí cerca ya no falta ninguno con foto.'); return; } const m = middle(b), c = scene.current!; c.goTo(m.x, m.y); choose({ ...m, b }); time(false); setCounting(true); };
  const save = (floors: number) => { const b = spot!.b!, kept = counts.keep(b.osm!, floors); recount(b, floors, SMALLEST_LOT); scene.current!.refresh(b); scene.current!.select(b); setShades(null); return kept; };
  const news = useMemo(() => { if (!s?.index || !a) return []; const at = toLngLat(s.index, s.controls.target.x, s.controls.target.y) as At; return changes.map((c) => ({ c, m: metresTo(c, at) })).filter((k) => k.m < 700).sort((x, y) => y.c.year - x.c.year || x.m - y.m).slice(0, 3).map((k) => k.c); }, [a, changes, s]);
  const openChange = (c: Change) => { leave(); setNote(''); setChange(c); s!.goTo(...toMetres(s!.index, ...middleOf(c))); };
  const rings = useMemo(() => (change && s?.index ? change.rings.map((k) => k.flatMap((q) => toMetres(s.index, ...q))) : null), [change, s?.index]);
  const pickRow = { on: over && 'row' in over ? over.row : null, kept: kept && 'row' in kept ? kept.row : null, onPoint: (id: string | null) => pointing.point(id === null ? null : { row: id }), onKeep: (id: string) => pointing.keep({ row: id }) };
  /** The rule on each block of a change. The middle of them all can fall on another one, or on a street. */
  const ringRules = useMemo(() => (rings ?? []).map((r) => { const q = insideOf(r), z = s!.ruleAt(...q); return { q, z }; }), [rings, version]), ruled = ringRules.find((k) => k.z?.tb) ?? ringRules.find((k) => k.z) ?? null;
  const seaside = !!a && !!s?.index && !!services?.sea.some((r) => { const t = s.controls.target; for (let i = 0, n = r.length; i < n; i += 2) if (apart(t.x, t.y, r[i], r[i + 1], r[(i + 2) % n], r[(i + 3) % n]) < 700) return true; return false; });
  const north = () => { const c = scene.current!, e = c.stand; if (!plan) c.standAt(e.x, e.y, e.distance, e.tilt, 0); };
  /** Everything the mouse does, from the keyboard. */
  const keys = (e: React.KeyboardEvent) => {
    const c = scene.current!; if (e.key === 'Enter') return tap.current(...c.project(c.controls.target.x, c.controls.target.y, 0)); if (!c.index || drawing) return;
    const k = c.stand, r = plan ? 0 : (k.turn * Math.PI) / 180, step = k.distance * 0.02, side = { ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? 0, ahead = { ArrowUp: 1, ArrowDown: -1 }[e.key] ?? 0, zoom = { '+': 0.85, '=': 0.85, '-': 1.18 }[e.key]; if (!side && !ahead && !zoom) return;
    e.preventDefault(); if (zoom || (e.shiftKey && !plan)) { if (!plan) c.standAt(k.x, k.y, Math.max(900, Math.min(8000, k.distance * (zoom ?? 1))), Math.max(5, Math.min(74, k.tilt - (e.shiftKey ? ahead * 5 : 0))), k.turn + (e.shiftKey ? side * 8 : 0)); }
    else c.goTo(k.x + (Math.cos(r) * side - Math.sin(r) * ahead) * step, k.y + (Math.sin(r) * side + Math.cos(r) * ahead) * step);
  };
  const perFloor = () => { const c = scene.current!, q = c.proposal!, H = canvas.current!.clientHeight; return ((c.project(q.x, q.y, 0)[1] - c.project(q.x, q.y, 10 * FLOOR)[1]) * H) / 10; };

  return <div className="alto" data-drawing={!!drawing} data-mine={!!p} data-paper={!!paper} data-under={!!under}>
    <main ref={main}>
      <canvas ref={canvas} tabIndex={0} aria-label="Modelo 3D del barrio. En 3D, arrastra para girar y usa el clic derecho para mover. En plano, arrastra para mover. Rueda para acercar. Con el teclado: flechas para mover, Mayúsculas y flechas para girar, más y menos para acercar. Toca un edificio, o pulsa Entrar para elegir el del centro." onKeyDown={keys} />
      <canvas className="names" ref={names} aria-hidden="true" />
      <Tag stage={main} title={under?.title ?? ''} hint={under?.hint ?? ''} />
      {held.current && <Pin ref={pin} text={!p && !spot!.b ? 'Este lugar' : (!p && spot!.b!.how === How.estimated && !grown ? 'Unos ' : '') + floorsText(p ? p.floors : floorsOf(spot!.b!.h + (spot!.b!.allowed - spot!.b!.h) * grown))} {...(p && !plan ? { floors: p.floors, perFloor, onPull: pull, onSettle: settle } : {})} />}
      {p && <div className="reach" ref={reach} hidden><span>{ringText}</span></div>}
      {drawing && <DrawLine stage={stage} limits={LIMITS} grain={grain} onDone={drawn} onCancel={() => drawn(null)} />}
      {rings && <Outline stage={stage} rings={rings} />}
      {p && plan && !p.block && !p.parts && <EditLine stage={stage} ring={p.r} limits={LIMITS} label="Tu edificio. Usa las flechas para moverlo." onReshape={(r) => reshape({ r })} onMove={(dx, dy) => reshape(moved(p, dx, dy))} onSettle={settle} />}
      <header><h1><a href={s?.index ? `./?p=${toLngLat(s.index, (here ?? s.controls.target).x, (here ?? s.controls.target).y).map((v) => v.toFixed(5)).join(',')}` : './'} title="Ver este lugar en el mapa">Alto</a></h1><Search load={() => source.streets()} places={PLACES} value={name} onFound={go} />
        <Switch label="Vista" value={plan ? 'plan' : 'model'} options={[{ id: 'model', name: '3D', icon: ModelIcon }, { id: 'plan', name: 'Plano', icon: PlanIcon }]} onChange={(v) => view(v === 'plan')} />
        <button className="tool" aria-pressed={!!drawing} onClick={() => (drawing ? drawn(null) : draw())}><DrawIcon /><span>Dibujar</span></button><ShareMenu onLink={() => copy()} onSheet={sheet} /></header>
      {said && <p className="note said" role="status">{said}</p>}
      {!error && !!missing && s!.idle && <p className="note act" role="alert">Falta cargar una parte <button onClick={() => { s!.retry(); bump((v) => v + 1); }}>Reintentar</button></p>}
      {(error || (note && !guide && !(missing && s!.idle))) && <p className="note" role="status">{error ? 'No se pudo cargar la ciudad. Recarga la página para intentarlo otra vez.' : note}</p>}
      <Compass ref={compass} onNorth={north} />
      <LayerStack label="Estilo del modelo" layers={LAYERS} value={look} onChange={setLook} />
      <div className="dock">{!p && <GrowBar n={a?.n ?? 0} mix={a?.mix ?? []} now={a?.floorsNow ?? 0} then={a?.floorsThen ?? 0} homes={a?.homes ?? 0} counted={a?.counted} partial={!!missing} grown={grown} onHold={hold} onGo={(v) => time(v === 1)} />}<SunArc hour={hour} season={season} onSeason={setSeason} onChange={setHour} /></div>
    </main>
    <aside>
      {(p || (!spot && !change)) && <Tabs<Lens | 'all'> label="Preguntas" value={p && whole ? 'all' : lens} tabs={p && !p.parts ? [{ id: 'all', name: p.block ? 'Cambio' : 'Balance', icon: BalanceIcon }, ...TABS] : TABS} onChange={show} />}
      <div className="body" ref={panel} key={p ? 'try' : counting ? `count${spot?.b?.osm}` : spot ? 'spot' : change ? change.id : lens}>
        {p?.block && whole && compared ? <RulePanel day={seasonOf(season).text} look={L} p={p} v={compared} stale={stale} blocks={blocks.current.length} onFloors={pull} onSettle={settle} onSheet={sheet} onLink={() => copy()} onClose={back} />
          : p ? <TryPanel changed={changed} failed={lost} reading={reading} j={j} law={law} day={seasonOf(season).text} said={p.parts ? change?.note?.ejemplo?.nota : undefined} onSheet={sheet} onLink={() => copy()} whole={whole && !p.block} onOpen={show} lens={lens} p={p} effect={s!.effect} beside={beside!} route={route} rule={rule} stale={stale} editing={plan} onFloors={pull} onSettle={settle} onEdit={() => view(true)} onAgain={draw} onClose={back} />
          : spot?.b && counting ? <CountPanel b={spot.b} total={counts.size} onSave={save} onNext={countNext} onClose={() => setCounting(false)} />
          : spot ? <PlacePanel changed={changed} failed={lost} b={spot.b} rule={rule} law={law} books={books} street={spot.b ? null : s!.streetAt(spot.x, spot.y, 20)} district={rule?.d ?? lookAroundDistrict(s!.loaded(), spot.x, spot.y)} season={seasonOf(season).text} allowed={allowed} shades={shades?.b === spot.b ? shades!.list : null} point={pickRow} onTry={() => { const { b, x, y } = spot; if (b) { place(b); onto.current = [x, y]; } else draw(); }} onRule={() => tryRule([[ground!.x, ground!.y]])} onNext={() => time(true)} onCount={() => setCounting(true)} papers={s?.index ? `./?p=${toLngLat(s.index, spot.x, spot.y).map((v) => v.toFixed(5)).join(',')}&pedir=1#comprar` : './'} onClose={back} />
          : change ? <ChangePanel c={change} rules={ringRules.map((k) => k.z)} onExample={() => example(change)} onRule={() => { if (ruled) tryRule([ruled.q]); }} onLink={() => copy()} onClose={leave} />
          : missing ? <p>{s!.idle ? 'No llegaron todos los datos de esta zona, así que no mostramos cifras a medias.' : 'Cargando…'}{s!.idle && <> <button className="again" onClick={() => { s!.retry(); bump((v) => v + 1); }}>Reintentar</button></>}</p>
          : a && a.n > 0 && lens === 'services' ? shared && <SharedPanel s={shared} soil={soil} onRetry={readServices} allowed={allowed} point={pickRow} onGo={(x, y) => s!.goTo(x, y)} />
          : a && a.n > 0 ? <><LensPanel lens={lens} allowed={allowed} look={L} a={a} at={over ?? under?.point ?? kept} kept={kept} onPoint={pointing.point} onKeep={pointing.keep} onStreet={(x, y) => s!.goTo(x, y)} />
            {lens === 'none' && !!news.length && <section><h2>Cambios de regla cerca</h2><ul className="news">{news.map((c) => <li key={c.id}><button onClick={() => openChange(c)}>{changeName(c)}<span>{c.year}</span></button></li>)}</ul><a className="again" href="./cambios.html">Ver todos los cambios</a></section>}
            {seaside && <p>Estás cerca del mar. El modelo es plano y no dibuja el acantilado: ahí las vistas y sombras pueden ser otras.</p>}
            {lens === 'height' && !allowed && <p>{num(a.counted)} están contados y {num(a.list.filter((b) => b.how === How.estimated).length)} estimados por satélite. <button className="again" onClick={countNext}>Ayuda a contar uno</button></p>}</>
          : a && s?.ready ? <p>Aquí no tenemos zonificación. Busca una calle de {list(COVERED)}.</p> : null}
        {!spot && !p && !change && lens !== 'services' && <details><summary>Cómo se calcula</summary><p>Contamos los edificios a 400 m del centro de la vista. El promedio de pisos usa solo los de altura contada o estimada. Los números del plano son pisos; donde nadie los ha contado no ponemos ninguno. El sol se simula con cielo despejado el 21 de marzo. La altura permitida es la que cabe en el lote que cada edificio parece ocupar, y crece sobre su huella actual. Los edificios sin altura conocida se dibujan de dos pisos{a ? `: aquí son ${a.n - a.known} de ${a.n}` : ''}. Las alturas que nadie ha contado se estiman con imágenes de satélite de 2023: frente a edificios contados, 86 % acierta con 2 pisos de margen en los de 1 a 3 pisos y menos de la mitad desde los 6. Datos: IMP, OpenStreetMap, Overture Maps, Google Open Buildings, 3D-GloBFP.</p><button className="again" onClick={() => setGuide(true)}>Ver la guía otra vez</button></details>}
      </div>
    </aside>
    {paper && <Sheet {...paper} onLink={() => copy(paper.url)} onClose={() => setPaper(null)} />}
    {guide && !drawing && opened.current && <Guide steps={steps} end="Explorar" other="Dibujar un edificio" onOther={draw} onClose={endGuide} />}
  </div>;
}

/** The building whose corner is nearest to a point, for an address that falls on the pavement. */
function closest(near: Building[], x: number, y: number, within: number): Building | null { let best: Building | null = null, d = within; for (const b of near) if (b.area > SMALLEST_LOT) for (let i = 0, n = b.r.length; i < n; i += 2) { const l = apart(x, y, b.r[i], b.r[i + 1], b.r[(i + 2) % n], b.r[(i + 3) % n]); if (l < d) { d = l; best = b; } } return best; }
/** Metres from a point to a side. */
const apart = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
/** The district of the nearest zone, for a point that falls on a street. */
const lookAroundDistrict = (tiles: Tile[], x: number, y: number) => { let best: string | undefined, d = 120; for (const t of tiles) for (const z of t.zones) { const l = Math.hypot(z.r[0] - x, z.r[1] - y); if (l < d) { d = l; best = z.d; } } return best; };
/** A point inside a ring: its centre, or the first one found when that falls outside. */
function insideOf(r: number[]): [number, number] {
  const n = r.length / 2, xs = r.filter((_, i) => !(i % 2)), ys = r.filter((_, i) => i % 2), c: [number, number] = [xs.reduce((a, b) => a + b, 0) / n, ys.reduce((a, b) => a + b, 0) / n], x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; if (inShape({ r }, ...c)) return c;
  for (let i = 1; i < 12; i++) for (let k = 1; k < 12; k++) { const q: [number, number] = [x0 + (w * i) / 12, y0 + (h * k) / 12]; if (inShape({ r }, ...q)) return q; } return c;
}
const middle = (b: Building) => { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let i = 0; i < b.r.length; i += 2) { x0 = Math.min(x0, b.r[i]); x1 = Math.max(x1, b.r[i]); y0 = Math.min(y0, b.r[i + 1]); y1 = Math.max(y1, b.r[i + 1]); } return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }; };
/** The direction of a building's longest wall, in degrees. */
function longest(b: Building): number {
  let best = 0, a = 0;
  for (let i = 0; i < b.r.length; i += 2) { const dx = b.r[(i + 2) % b.r.length] - b.r[i], dy = b.r[(i + 3) % b.r.length] - b.r[i + 1], l = Math.hypot(dx, dy); if (l > best) { best = l; a = Math.atan2(dy, dx); } }
  return (a * 180) / Math.PI;
}
