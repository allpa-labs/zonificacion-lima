// Floating map controls: the 3D switch, the layer picker ("Capas"), and the dock of the active analysis layer.
import { useEffect, useRef, useState } from 'react';
import { DAYS } from '../domain/daylight';
import { hourFactor, TRAFFIC_HOURS } from '../domain/traffic';
import { useApp, type Analysis } from '../state/store';
import { totals, C } from './layers/analysis';
import { baseFor } from './registry';

const ANALYSES: { k: Exclude<Analysis, 'none'>; t: string; d: string; icon: string }[] = [
  { k: 'sol', t: 'Sol y sombra', d: 'Sombras por hora, hoy y con lo permitido', icon: '☀' },
  { k: 'densidad', t: 'Densidad', d: 'Habitantes por hectárea', icon: '◼' },
  { k: 'trafico', t: 'Tráfico simulado', d: 'Autos por hora hacia las avenidas, de 6:00 a 22:00', icon: '↗' },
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
        <button className={`tbtn${open ? ' on' : ''}`} aria-expanded={open} aria-controls="layers" onClick={() => setOpen(!open)} title="Capas">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5Zm-7.6 8.2L2 12.4l10 5 10-5-2.4-1.2L12 15l-7.6-3.8Zm0 4.4L2 16.8l10 5 10-5-2.4-1.2L12 19.4l-7.6-3.8Z" fill="currentColor" /></svg>
          <span>Capas</span>
        </button>
        <button className={`tbtn${s.threeD ? ' on' : ''}`} aria-pressed={s.threeD} onClick={() => s.set3D(!s.threeD)} title="Vista 3D"><b>3D</b></button>
      </div>
      {open ? (
        <div className="pop" id="layers" role="dialog" aria-label="Capas del mapa">
          <h3>Mapa</h3>
          <div className="seg two">
            {(['z', 'h'] as const).map((m) => <button key={m} id={`m-${m}`} aria-pressed={s.mode === m} onClick={() => s.setMode(m)}>{baseFor(m).label}</button>)}
          </div>
          <label className="sw-row"><span><b>Edificios en 3D</b><small>Con un fantasma a la altura permitida</small></span>
            <input type="checkbox" role="switch" checked={s.threeD} onChange={(e) => s.set3D(e.target.checked)} /></label>
          <h3>Análisis</h3>
          <div className="alist">
            {ANALYSES.map((a) => (
              <button key={a.k} aria-pressed={s.analysis === a.k} onClick={() => { s.setAnalysis(s.analysis === a.k ? 'none' : a.k); setOpen(false); }}>
                <span className="ai" aria-hidden="true">{a.icon}</span><span><b>{a.t}</b><small>{a.d}</small></span>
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
  const TK = s.model?.TK, f = TK ? hourFactor(TK, s.hour) : 1;
  const T = s.model ? totals(s.model, f) : null;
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
    title = `Tráfico simulado · ${hh(s.hour)}`;
    const P = TK?.by_hour, hours = Array.from({ length: TRAFFIC_HOURS[1] - TRAFFIC_HOURS[0] + 1 }, (_, i) => TRAFFIC_HOURS[0] + i);
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido']])}
      {P ? (
        <div className="day" role="group" aria-label="Hora del día">
          {hours.map((h) => (
            <button key={h} aria-pressed={Math.floor(s.hour) === h} title={`${h}:00`} onClick={() => s.setSun(s.day, h)}>
              <span style={{ height: `${Math.round(100 * hourFactor(TK!, h))}%` }} /><em>{h % 3 === 0 ? h : ''}</em>
            </button>
          ))}
        </div>
      ) : null}
      <label className="slider"><span>{hh(s.hour)}</span><input type="range" min={TRAFFIC_HOURS[0]} max={TRAFFIC_HOURS[1]} step={0.5} value={Math.min(TRAFFIC_HOURS[1], Math.max(TRAFFIC_HOURS[0], s.hour))} onChange={(e) => s.setSun(s.day, +e.target.value)} aria-label="Hora" /></label>
      <Ramp R={C.traffic} labels={['<50', '150', '400', '800', '+']} />
      <p className="unit">autos por hora en cada tramo a las {hh(s.hour)} · ● autos que llegan a cada avenida</p>
      {T ? <p className="tot"><b>{n0(T.ch)}</b> autos/hora hacia las avenidas a las {hh(s.hour)} hoy → <b className="m">{n0(T.cm)}</b> con lo permitido</p> : null}
    </>);
    note = R?.traffic?.src ?? '';
  } else {
    title = 'Edificios en 3D';
    const n = s.model?.count;
    body = (<>
      {sc([['hoy', 'Hoy'], ['max', 'Con lo permitido']])}
      <div className="keys">
        <span><i style={{ background: C.osm }} />Altura de OpenStreetMap{n ? ` (${n0(n.osm)})` : ''}</span>
        <span><i style={{ background: C.est }} />Estimada, 3D-GloBFP{n ? ` (${n0(n.estimado)})` : ''}</span>
        <span><i style={{ background: C.ghost, opacity: 0.45 }} />Lo que permite la zonificación</span>
      </div>
    </>);
    note = 'Pisos de 3 m. La estimada subestima las torres y exagera las casas bajas; el fantasma es el lote típico de 300 m² sin bonos.';
  }
  return (
    <div className="dock" role="region" aria-label={title}>
      <header><b>{title}</b><button className="x" aria-label="Cerrar capa" onClick={close}>×</button></header>
      {body}
      {note ? <details className="how"><summary>Cómo se calcula</summary><p>{note}</p></details> : null}
    </div>
  );
}
