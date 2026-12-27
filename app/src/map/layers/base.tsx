// Zoning and allowed-height fills: the two base layers the "Zonas / Altura permitida" toggle switches between.
import { T } from '../theme';
import type { ExpressionSpecification } from 'maplibre-gl';
import { FORMULA_COLOR, HB, HB_DARK, NO_DATA_COLOR, ZC, ZLEG } from '../../ui/palette';
import type { MapLayerModule } from '../types';
import { ensureSource, show, strip } from './util';

const zoneMatch = (): ExpressionSpecification => {
  const zm: any[] = ['match', ['get', 'z']];
  for (const k in ZC) zm.push(k, ZC[k]);
  zm.push(T.land);
  return zm as ExpressionSpecification;
};
const hc = (i: number) => (T.dark ? HB_DARK[i] : HB[i][1]);
const ramp = (v: any): ExpressionSpecification => ['step', v, hc(0), 4, hc(1), 6, hc(2), 9, hc(3), 13, hc(4), 21, hc(5)];
const EST_OPACITY: ExpressionSpecification = ['case', ['==', ['get', 'tf'], 'estimate'], 0.45, 0.9];
/** Base fills fade behind the Colaborar outlines and behind an analysis layer. */
const fo = (view: string, a?: string) => (view === 'mapear' ? 0.22 : a && a !== 'none' ? 0.18 : null);

export const zoning: MapLayerModule = {
  id: 'zoning', label: 'Zonas', group: 'base', layerIds: ['z-fill'],
  add(map, D) {
    ensureSource(map, 'z', () => ({ type: 'geojson', data: strip(D.zoning) }));
    map.addLayer({ id: 'z-fill', type: 'fill', source: 'z', layout: { visibility: 'none' }, paint: { 'fill-color': zoneMatch(), 'fill-opacity': 0.8 } });
  },
  update(map, s) { show(map, 'z-fill', s.mode === 'z'); map.setPaintProperty('z-fill', 'fill-opacity', fo(s.view, s.analysis) ?? 0.8); },
  legend: () => <div className="g">{ZLEG.map(([c, n]) => <div key={c}><span className="sw" style={{ background: ZC[c] }}></span>{n}</div>)}</div>,
};

export const heights: MapLayerModule = {
  id: 'heights', label: 'Altura permitida', group: 'base', layerIds: ['h-fill', 'p-fill'],
  add(map, D) {
    ensureSource(map, 'z', () => ({ type: 'geojson', data: strip(D.zoning) }));
    ensureSource(map, 'pl', () => ({ type: 'geojson', data: strip(D.plan) }));
    map.addLayer({ id: 'h-fill', type: 'fill', source: 'z', paint: { 'fill-color': ['case', ['has', 'tb'], ramp(['get', 'tb']), ['==', ['get', 'tf'], 'formula'], FORMULA_COLOR, T.dark ? '#2B2E33' : NO_DATA_COLOR], 'fill-opacity': EST_OPACITY } });
    // heights-plan strips: tb is the plan height for a 300 m² lot in the zone under it (scripts/build_app_data.py)
    map.addLayer({ id: 'p-fill', type: 'fill', source: 'pl', filter: ['has', 'tb'], paint: { 'fill-color': ramp(['get', 'tb']), 'fill-opacity': 0.95 } });
  },
  update(map, s) {
    show(map, 'h-fill', s.mode === 'h'); show(map, 'p-fill', s.mode === 'h');
    map.setPaintProperty('p-fill', 'fill-opacity', fo(s.view, s.analysis) ?? 0.95);
    map.setPaintProperty('h-fill', 'fill-opacity', fo(s.view, s.analysis) ?? EST_OPACITY);
  },
  legend: (s) => (
    <>
      <b>Pisos permitidos</b>, lote de 300 m², sin bonos
      <div className="g">
        {HB.map((b, i) => <div key={b[2]}><span className="sw" style={{ background: hc(i) }}></span>{b[2]}</div>)}
        <div><span className="sw" style={{ background: FORMULA_COLOR }}></span>1.5(a+r) sin ancho</div>
        <div><span className="sw" style={{ background: NO_DATA_COLOR }}></span>Sin dato</div>
      </div>
      <div style={{ marginTop: 4 }}>Tono pálido: estimado · trazo punteado: cambio de zonificación · contorno fino (con zoom): edificio con pisos en OpenStreetMap{s.view === 'mapear' ? ' · rojo / ámbar / gris: sin pisos, por prioridad' : ''}</div>
    </>
  ),
};

export const zoneLines: MapLayerModule = {
  id: 'zone-lines', group: 'context', layerIds: ['z-line'],
  add(map) { map.addLayer({ id: 'z-line', type: 'line', source: 'z', paint: { 'line-color': T.street, 'line-width': 0.8 } }); },
};
