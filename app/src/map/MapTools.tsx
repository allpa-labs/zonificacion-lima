// Floating map controls: the 3D switch, the layer picker ("Capas"), and the dock of the active analysis layer.
import { useEffect, useRef, useState } from 'react';
import { DAYS } from '../domain/daylight';
import { useApp, type Analysis } from '../state/store';
import { carRange } from '../city/roads.ts';
import { totals, C } from './layers/analysis';
import { CT } from './layers/traffic';
import { baseFor } from './registry';
import { IconClose, IconCube, IconDensity, IconFlow, IconLayers, IconSun } from '../ui/icons';

const ANALYSES: { k: Exclude<Analysis, 'none'>; t: string; d: string; icon: React.ReactNode }[] = [
  { k: 'sol', t: 'Sol y sombra', d: 'Sombras por hora, hoy y con lo permitido', icon: <IconSun /> },
  { k: 'densidad', t: 'Densidad', d: 'Habitantes por hectárea', icon: <IconDensity /> },
  { k: 'trafico', t: 'Tráfico', d: 'Autos de las viviendas en hora punta, y avenidas lentas', icon: <IconFlow /> },
];

export function MapTools() {
  const [open, setOpen] = useState(false);
  const s = useApp();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  return (
    <div className="tools" ref={ref}>
      <div className="tgroup">
        <button className={`tbtn${open ? ' on' : ''}`} aria-expanded={open} aria-controls="layers" aria-label="Capas" onClick={() => setOpen(!open)} title="Capas"><IconLayers /></button>
        <button className={`tbtn${s.threeD ? ' on' : ''}`} aria-pressed={s.threeD} aria-label="Vista 3D" onClick={() => s.set3D(!s.threeD)} title="Vista 3D"><IconCube /></button>
      </div>
      {open ? (
        <div className="pop" id="layers" role="dialog" aria-label="Capas del mapa">
          <h3>Mapa</h3>
          <div className="seg two">
            {(['z', 'h'] as const).map((m) => <button key={m} id={`m-${m}`} aria-pressed={s.mode === m} onClick={() => s.setMode(m)}>{baseFor(m).label}</button>)}
          </div>
          <label className="sw-row"><span>Edificios en 3D</span>
            <input type="checkbox" role="switch" checked={s.threeD} onChange={(e) => s.set3D(e.target.checked)} /></label>
          <h3 className="sec-h">Análisis</h3>
          <div className="alist">
            {ANALYSES.map((a) => (
              <button key={a.k} title={a.d} aria-pressed={s.analysis === a.k} onClick={() => { s.setAnalysis(s.analysis === a.k ? 'none' : a.k); setOpen(false); }}>
                <span className="ai" aria-hidden="true">{a.icon}</span><span><b>{a.t}</b></span>
              </button>
            ))}
          </div>
          <details className="bleg"><summary>Leyenda del mapa base</summary>{baseFor(s.mode).legend?.({ view: s.view, mode: s.mode })}</details>
        </div>
      ) : null}
    </div>
  );
}

const Ramp = ({ R, labels }: { R: [number, string][]; labels: string[] }) => (
  <>
    <div className="ramp">{R.map(([, c], i) => <span key={i} style={{ background: c }} />)}</div>
    <div className="rampl">{labels.map((l, i) => <span key={i}>{l}</span>)}</div>
  </>
);
const hh = (h: number) => `${Math.floor(h)}:${h % 1 ? '30' : '00'}`;
const n0 = (x: number) => Math.round(x).toLocaleString('es-PE');

/** The bar for the active analysis (or the 3D legend): scenario, its controls, a legend and one line of method. */
export function Dock() {
  const s = useApp();
  const R = s.R;
  if (s.analysis === 'none' && !s.threeD) return null;
  const T = s.model ? totals(s.model) : null;
  const homes = s.roads?.homes ? { now: carRange(s.roads.homes[0]), all: carRange(...s.roads.homes, s.roads.one) } : null;
  const sc = (opts: [typeof s.scenario, string][]) => (
    <div className="seg" role="group" aria-label="Escenario">
      {opts.map(([k, l]) => <button key={k} aria-pressed={s.scenario === k} onClick={() => s.setScenario(k)}>{l}</button>)}
    </div>
  );
  const close = () => (s.analysis !== 'none' ? s.setAnalysis('none') : s.set3D(false));
  let title = '', body: React.ReactNode = null, note = '';
  if (s.analysis === 'sol') {
    title = 'Sol y sombra';
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido']])}
      <div className="seg" role="group" aria-label="Día">
        {(Object.keys(DAYS) as (keyof typeof DAYS)[]).map((d) => <button key={d} aria-pressed={s.day === d} onClick={() => s.setSun(d, s.hour)}>{d === 'jun' ? '21 jun · invierno' : '21 dic · verano'}</button>)}
      </div>
      <label className="slider"><span>{hh(s.hour)}</span><input type="range" min={7} max={17} step={0.5} value={Math.min(17, Math.max(7, s.hour))} onChange={(e) => s.setSun(s.day, +e.target.value)} aria-label="Hora" /></label>
      <div className="keys"><span><i style={{ background: C.shadow, opacity: 0.6 }} />Sombra hoy</span>{s.scenario !== 'hoy' ? <span><i style={{ background: C.ghost, opacity: 0.5 }} />Sombra nueva con lo permitido</span> : null}</div>
    </>);
    note = R?.daylight?.src ?? '';
  } else if (s.analysis === 'densidad') {
    title = 'Densidad';
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido'], ['inc', 'Aumento']])}
      {s.scenario === 'inc' ? <Ramp R={C.inc} labels={['<50', '200', '500', '1000', '+']} /> : <Ramp R={C.crowd} labels={['<100', '250', '500', '1000', '2000', '+']} />}
      <p className="unit">habitantes por hectárea, cuadros de 100 m</p>
      {T ? <p className="tot"><b>{n0(T.hoy)}</b> habitantes estimados hoy → <b className="m">{n0(T.max)}</b> con lo permitido</p> : null}
    </>);
    note = R?.impact?.src?.assume ?? '';
  } else if (s.analysis === 'trafico') {
    const out = s.rush === 'out', all = s.scenario !== 'hoy';
    title = 'Tráfico en hora punta';
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido']])}
      <div className="seg" role="group" aria-label="Hora punta">
        <button aria-pressed={out} onClick={() => useApp.setState({ rush: 'out' })}>Mañana, 7–9</button>
        <button aria-pressed={!out} onClick={() => useApp.setState({ rush: 'in' })}>Tarde, 17–20</button>
      </div>
      {!s.roads ? <p className="unit" aria-busy="true">Cargando las calles…</p> : null}
      <Ramp R={CT.ramp} labels={['<10', '30', '100', '300', '+']} />
      <p className="unit">Calles: autos por hora que {out ? 'salen de' : 'vuelven a'} las viviendas, aproximado</p>
      <div className="keys">
        <span><i style={{ background: CT.slow }} />Avenida lenta</span>
        <span><i style={{ background: CT.fair }} />Menos lenta</span>
        <span><i style={{ background: CT.unknown }} />Sin medición publicada</span>
      </div>
      {homes ? <p className="tot">Entre <b>{n0(homes.now[0])}</b> y <b>{n0(homes.now[1])}</b> autos {out ? 'salen de' : 'vuelven a'} las viviendas en una hora{all ? <>. Si todo lo permitido se construyera, entre <b className="m">{n0(homes.all[0])}</b> y <b className="m">{n0(homes.all[1])}</b></> : null}.</p> : null}
      <p className="unit">Los autos {all ? 'azules y morados salen de viviendas de hoy y nuevas' : 'azules salen de viviendas'}. En las avenidas el movimiento es una ilustración, no un conteo.
        {' '}{matchMedia('(prefers-reduced-motion: reduce)').matches ? null : <button className="link" aria-pressed={!s.moving} onClick={() => useApp.setState({ moving: !s.moving })}>{s.moving ? 'Pausar' : 'Mover'}</button>}</p>
    </>);
    note = R?.traffic?.src ?? '';
  } else {
    title = 'Edificios en 3D';
    const n = s.model?.count;
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido']])}
      <div className="keys">
        <span><i style={{ background: C.osm }} />Altura de OpenStreetMap{n ? ` (${n0(n.osm)})` : ''}</span>
        <span><i style={{ background: C.est }} />Estimada por satélite{n ? ` (${n0(n.estimado)})` : ''}</span>
        <span><i style={{ background: C.ghost, opacity: 0.45 }} />Lo que permite la zonificación</span>
      </div>
    </>);
    note = 'Pisos de 3 m. La estimada suele ver bajas las torres; el fantasma es el lote típico de 300 m² sin bonos.';
  }
  return (
    <div className="dock" role="region" aria-label={title}>
      <header><b>{title}</b><button className="x" aria-label="Cerrar capa" onClick={close}><IconClose /></button></header>
      {body}
      {note ? <details className="how"><summary>Cómo se calcula</summary><p>{note}</p></details> : null}
    </div>
  );
}
