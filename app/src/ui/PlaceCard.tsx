// The selected place: what and where it is, the two figures that matter, then a row of metrics that each open
// their map layer.
import { useEffect, useMemo, useState } from 'react';
import type { Model } from '../domain/analysis';
import { allowedAt } from '../domain/buildings';
import { cellAt, perHa } from '../domain/crowding';
import type { Day } from '../domain/daylight';
import type { Ctx } from '../domain/engine';
import { fmt } from '../domain/geometry';
import type { Dataset, Rules } from '../domain/types';
import { buildingAt } from '../map/layers/analysis';
import { trafficAt, type Near } from '../map/layers/traffic';
import { sunAsync } from '../state/compute';
import { formFloors, useApp, type Analysis } from '../state/store';
import { NO_DATA_COLOR, ZC } from './palette';
import { phone, useToast } from './feedback';
import { smallest } from '../city/lot';
import { lawAt } from '../preview/law';
import { IconClose, IconCube, IconDensity, IconShare, IconSun } from './icons';
import { ALTO_MOST, altoURL } from './links';

export interface PlaceMetrics {
  allowed: number | null; zone: string | null;
  today: { floors: number | null; src: 'osm' | 'estimado' | 'none' } | null;
  sun: { hoy: number; max: number } | null;
  crowd: { hoy: number; max: number } | null;
}

export function placeMetrics(D: Dataset, M: Model | null, c: Ctx): PlaceMetrics {
  const a = allowedAt(D, c.p), b = buildingAt(M, c.p);
  if (!M) return { allowed: a.floors, zone: a.zone, today: null, sun: null, crowd: null };
  const cell = cellAt(M.grid, c.p);
  return {
    allowed: a.floors, zone: a.zone,
    today: b ? { floors: b.floors, src: b.src } : null,
    sun: null,
    crowd: cell ? { hoy: perHa(cell.hoy, M.grid.size), max: perHa(cell.max, M.grid.size) } : null,
  };
}

const r0 = (x: number) => Math.round(x).toLocaleString('es-PE');
const hrs = (x: number) => { const h = Math.floor(x + 1e-9), m = Math.round((x - h) * 60); return m ? `${h} h ${m}` : `${h} h`; };

function Metric({ k, label, hoy, max, fmtv, on, est }: { k: Analysis; label: string; hoy: number; max: number; fmtv: (x: number) => string; on: boolean; est: string }) {
  const setAnalysis = useApp((s) => s.setAnalysis);
  const same = Math.abs(max - hoy) < 0.01;
  return (
    <button className={`metric${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setAnalysis(on ? 'none' : k)} title={`${on ? 'Ocultar' : 'Ver'} en el mapa (${est})`}>
      <span className="ml">{label}</span>
      <span className="mv">{fmtv(hoy)}</span>
      <span className="md">{same ? 'igual con lo permitido' : <><b>{fmtv(max)}</b> con lo permitido</>}</span>
    </button>
  );
}
const span = ([a, b]: [number, number]) => (b < 1 ? '0' : a === b ? r0(b) : `${r0(a)}–${r0(b)}`);
/** A side street has a range of cars. An avenue has the speed somebody measured, or nothing we can stand behind. */
function Traffic({ near, loading, on }: { near: Near | null; loading: boolean; on: boolean }) {
  const setAnalysis = useApp((s) => s.setAnalysis);
  if (loading) return <Wait label="Tráfico" />;
  if (!near) return null;
  const { avenue, speed, today, all } = near;
  return (
    <button className={`metric${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setAnalysis(on ? 'none' : 'trafico')} title={`${on ? 'Ocultar' : 'Ver'} en el mapa (${avenue ? 'de paso' : 'aproximado'})`}>
      <span className="ml">{!avenue ? 'Autos/h, punta' : speed ? 'Velocidad, km/h' : 'Tráfico'}</span>
      <span className="mv">{!avenue ? span(today) : speed ? `${speed.mean[0]}–${speed.mean[1]}` : 'De paso'}</span>
      <span className="md">{!avenue ? (String(all) === String(today) ? 'solo de sus viviendas' : <><b>{span(all)}</b> con lo permitido</>) : speed ? `promedio; ${speed.worst} en lo peor` : 'no hallamos un conteo'}</span>
    </button>
  );
}
const Wait = ({ label }: { label: string }) => (
  <div className="metric wait" aria-busy="true" aria-label={`${label}: calculando`}><span className="ml">{label}</span><span className="sk v" /><span className="sk d" /></div>
);

/** Link to this place and the figures typed in, with the current tab. */
function shareURL(p: [number, number], fl: string, example: boolean) {
  const q = new URLSearchParams({ p: `${p[0].toFixed(5)},${p[1].toFixed(5)}` });
  if (fl && !example) q.set('f', fl);
  return `${location.origin}${location.pathname}?${q.toString().replace('%2C', ',')}${location.hash}`;
}

export function PlaceCard({ D, R, cur }: { D: Dataset; R: Rules; cur: Ctx }) {
  const model = useApp((s) => s.model), day = useApp((s) => s.day), analysis = useApp((s) => s.analysis), clear = useApp((s) => s.clearSelection);
  const form = useApp((s) => s.form), fl = form.fl, view = useApp((s) => s.view), example = useApp((s) => s.example);
  const roads = useApp((s) => s.roads), rush = useApp((s) => s.rush);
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
  const m = { ...m0, sun }, near = useMemo(() => (roads ? trafficAt(roads, cur.p, rush) : null), [roads, cur, rush]);
  const zname = cur.z ? R.zone_names?.[cur.z] ?? cur.z : 'Sin zona';
  const src = m.today?.src === 'osm' ? 'OpenStreetMap' : m.today?.src === 'estimado' ? 'Estimado por satélite' : null;
  const share = async () => {
    const url = shareURL(cur.p, fl, example);
    try {
      if (phone() && navigator.share) { await navigator.share({ title: cur.street || 'Cuántos pisos', url }); return; }
      await navigator.clipboard.writeText(url);
      useToast.setState({ msg: 'Enlace copiado' });
      setTimeout(() => useToast.setState((t) => (t.msg === 'Enlace copiado' ? { msg: null } : t)), 2200);
    } catch { /* closed the share sheet, or no clipboard permission */ }
  };
  const F = view === 'comprar' ? formFloors(form) : null, name = cur.street;
  const sunLabel = `Sol en el suelo, 21 ${day}`;
  // the 3D model reads the same rule: where two streets give two figures, both pages show both
  const law = useMemo(() => (cur.d ? lawAt({ D, R }, cur.p, m0.allowed ?? undefined) : null), [D, R, cur, m0.allowed]), two = law?.doubt, least = smallest(R, cur, 300);
  return (
    <section className="place" aria-label="Lugar elegido">
      <header>
        <div>
          <h2 className="pt">{cur.street || 'Punto en el mapa'}</h2>
          <p className="ps">{cur.d || 'Fuera de los tres distritos'}</p>
        </div>
        <div className="acts">
          <button className="icon" aria-label="Compartir este lugar" title="Compartir" onClick={share}><IconShare /></button>
          <button className="x" aria-label="Quitar selección" title="Cerrar" onClick={clear}><IconClose /></button>
        </div>
      </header>
      <div className="chips">
        <span className="chip"><i style={{ background: (cur.z && ZC[cur.z]) || NO_DATA_COLOR }} />{cur.z ? <>{cur.z} · {zname}</> : zname}</span>
        {cur.w ? <span className="chip">Vía de {fmt(cur.w)} m</span> : null}
      </div>
      <div className="hero">
        <div>
          <span className="hl">Pisos permitidos</span>
          <span className="hn">{law?.loose ? '~' : ''}{two ? `${two[0]} o ${two[1]}` : m.allowed ?? '–'}</span>
          <span className="hsub">{two ? 'Según a qué avenida dé el lote' : law?.loose ? 'Aproximado: este frente no tiene cifra' : least ? `En lotes de ${least} m² o más` : m.allowed ? `Lote de 300 m², sin bonos${law?.guessed ? '. Es nuestro estimado' : ''}` : cur.d ? 'El plano no da un número aquí' : 'No tenemos la regla de aquí'}</span>
        </div>
        <div className="today">
          <span className="hl">Pisos hoy</span>
          <span className="hn s">{m.today?.floors ?? '–'}</span>
          <span className={`hsub${m.today?.src === 'estimado' ? ' est' : ''}`}>{m.today ? (src ?? 'Sin dato de altura') : 'Sin contorno en OpenStreetMap'}</span>
        </div>
      </div>
      {law?.street ? <p className="note"><b>La altura puede ser otra.</b> {law.street}</p> : null}
      {model ? (
        <div className="metrics">
          {m.sun ? <Metric k="sol" label={sunLabel} hoy={m.sun.hoy} max={m.sun.max} fmtv={hrs} on={analysis === 'sol'} est="estimado" /> : <Wait label={sunLabel} />}
          {m.crowd ? <Metric k="densidad" label="Habitantes / ha" hoy={m.crowd.hoy} max={m.crowd.max} fmtv={r0} on={analysis === 'densidad'} est="estimado" /> : null}
          <Traffic near={near} loading={!roads} on={analysis === 'trafico'} />
        </div>
      ) : (
        <div className="metrics"><Wait label={sunLabel} /><Wait label="Habitantes / ha" /><Wait label="Tráfico" /></div>
      )}
      {cur.d ? (
        <nav className="to3d" aria-label="En 3D">
          <a href={altoURL(cur.p, { name })}><IconCube />Verlo en 3D</a>
          <a href={altoURL(cur.p, { name, grown: true })}><IconSun />Qué puede crecer</a>
          {F && F <= ALTO_MOST ? <a href={altoURL(cur.p, { name, floors: F })}><IconDensity />Probar {F} {F === 1 ? 'piso' : 'pisos'}</a> : null}
        </nav>
      ) : null}
    </section>
  );
}
