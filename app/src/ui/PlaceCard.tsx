// The selected place, Apple-Maps style: what and where it is, then a row of metrics that each open their map layer.
import { useEffect, useMemo, useState } from 'react';
import type { Model } from '../domain/analysis';
import { allowedAt } from '../domain/buildings';
import { cellAt, perHa } from '../domain/crowding';
import type { Day } from '../domain/daylight';
import type { Ctx } from '../domain/engine';
import { fmt } from '../domain/geometry';
import { edgeNear, exitNear, hourFactor } from '../domain/traffic';
import type { Dataset, Rules } from '../domain/types';
import { buildingAt } from '../map/layers/analysis';
import { sunAsync } from '../state/compute';
import { useApp, type Analysis } from '../state/store';
import { ZC } from './palette';

export interface PlaceMetrics {
  allowed: number | null; zone: string | null;
  today: { floors: number | null; src: 'osm' | 'estimado' | 'none' } | null;
  sun: { hoy: number; max: number } | null;
  crowd: { hoy: number; max: number } | null;
  cars: { hoy: number; max: number } | null;
}

export function placeMetrics(D: Dataset, M: Model | null, c: Ctx): PlaceMetrics {
  const a = allowedAt(D, c.p), b = buildingAt(M, c.p);
  if (!M) return { allowed: a.floors, zone: a.zone, today: null, sun: null, crowd: null, cars: null };
  const cell = cellAt(M.grid, c.p), e = edgeNear(M.G, M.flows, c.p, 80) ?? exitNear(M.G, M.flows, c.p);
  return {
    allowed: a.floors, zone: a.zone,
    today: b ? { floors: b.floors, src: b.src } : null,
    sun: null,
    crowd: cell ? { hoy: perHa(cell.hoy, M.grid.size), max: perHa(cell.max, M.grid.size) } : null,
    cars: e ? { hoy: e.hoy, max: e.max } : null,
  };
}

const r0 = (x: number) => Math.round(x).toLocaleString('es-PE');
const hrs = (x: number) => { const h = Math.floor(x + 1e-9), m = Math.round((x - h) * 60); return m ? `${h} h ${m}` : `${h} h`; };

function Metric({ k, label, hoy, max, fmtv, unit, on, worse }: { k: Analysis; label: string; hoy: number; max: number; fmtv: (x: number) => string; unit: string; on: boolean; worse: 'down' | 'up' }) {
  const setAnalysis = useApp((s) => s.setAnalysis);
  const d = max - hoy, bad = worse === 'up' ? d > 0.01 : d < -0.01;
  return (
    <button className={`metric${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setAnalysis(on ? 'none' : k)} title={on ? 'Ocultar capa' : 'Ver en el mapa'}>
      <span className="ml">{label}</span>
      <span className="mv">{fmtv(hoy)}<small>{unit}</small></span>
      <span className={`md${bad ? ' bad' : ''}`}>{Math.abs(d) < 0.01 ? 'sin cambio' : <>→ {fmtv(max)} con lo permitido</>}</span>
    </button>
  );
}

export function PlaceCard({ D, R, cur }: { D: Dataset; R: Rules; cur: Ctx }) {
  const model = useApp((s) => s.model), day = useApp((s) => s.day), hour = useApp((s) => s.hour), analysis = useApp((s) => s.analysis), clear = useApp((s) => s.clearSelection);
  const m0 = useMemo(() => placeMetrics(D, model, cur), [D, model, cur]);
  // sun hours come from the worker, a moment later
  const [sun, setSun] = useState<PlaceMetrics['sun']>(null);
  useEffect(() => {
    setSun(null);
    if (!model) return;
    let live = true;
    sunAsync(cur.p, day).then((r) => { if (live && r) setSun(r); });
    return () => { live = false; };
  }, [model, cur, day]);
  const m = { ...m0, sun };
  const zname = cur.z ? R.zone_names?.[cur.z] ?? cur.z : 'Sin zona';
  const src = m.today?.src === 'osm' ? 'OpenStreetMap' : m.today?.src === 'estimado' ? 'estimado' : null;
  return (
    <section className="place" aria-label="Lugar elegido">
      <header>
        <div>
          <h2 className="pt">{cur.street || 'Punto en el mapa'}</h2>
          <p className="ps">{cur.d || '—'}</p>
        </div>
        <button className="x" aria-label="Quitar selección" onClick={clear}>×</button>
      </header>
      <div className="chips">
        <span className="chip"><i style={{ background: (cur.z && ZC[cur.z]) || '#e3e1d6' }} />{cur.z ? <b>{cur.z}</b> : null} {zname}</span>
        {cur.w ? <span className="chip">Vía de {fmt(cur.w)} m</span> : null}
      </div>
      <div className="hero">
        {m.allowed ? <div><span className="hn">{m.allowed}</span><span className="hl">pisos permitidos<br /><small>lote típico de 300 m², sin bonos</small></span></div>
          : <div><span className="hl">Sin altura fijada<br /><small>la zonificación no da pisos aquí (parque, equipamiento o regla especial)</small></span></div>}
        <div className="today">{m.today?.floors ? <span className="hn s">{m.today.floors}</span> : null}<span className="hl">{m.today ? 'pisos hoy' : 'sin edificio aquí'}{src ? <><br /><small className={m.today?.src === 'estimado' ? 'est' : ''}>{src}</small></> : null}</span></div>
      </div>
      {model ? (
        <div className="metrics">
          {m.sun ? <Metric k="sol" label={`Sol directo · 21 ${day}`} hoy={m.sun.hoy} max={m.sun.max} fmtv={hrs} unit="" on={analysis === 'sol'} worse="down" />
            : <div className="metric wait" aria-busy="true"><span className="ml">Sol directo · 21 {day}</span><span className="mv">…</span></div>}
          {m.crowd ? <Metric k="densidad" label="Habitantes / ha" hoy={m.crowd.hoy} max={m.crowd.max} fmtv={r0} unit="" on={analysis === 'densidad'} worse="up" /> : null}
          {m.cars ? <Metric k="trafico" label={`Autos / hora · ${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`} hoy={m.cars.hoy * hourFactor(model.TK, hour)} max={m.cars.max * hourFactor(model.TK, hour)} fmtv={r0} unit="" on={analysis === 'trafico'} worse="up" /> : null}
        </div>
      ) : <p className="soft">Calculando sol, densidad y tráfico…</p>}
    </section>
  );
}
