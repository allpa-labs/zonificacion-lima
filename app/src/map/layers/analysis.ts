// 3D buildings with the zoning ghost, the selected building, and the daylight and crowding layers. All of them
// read the Model built in src/domain/analysis.ts.
import { T } from '../theme';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import type { Model } from '../../domain/analysis';
import type { Building } from '../../domain/buildings';
import { perHa } from '../../domain/crowding';
import { shadowsAsync } from '../../state/compute';
import { inPoly } from '../../domain/geometry';
import type { LngLat } from '../../domain/types';
import type { MapLayerModule } from '../types';
import { EMPTY, show } from './util';

export const C = {
  get osm() { return T.dark ? '#5A5F66' : '#C4C9D0'; }, get est() { return T.dark ? '#3A3D42' : '#E2E5E9'; }, get ghost() { return T.allowed; }, shadow: '#1d2c45', get sel() { return T.here; },
  crowd: [[100, '#eef0f7'], [250, '#c9d3ec'], [500, '#8ea6da'], [1000, '#4d6dc0'], [2000, '#283f95'], [1e9, '#121d55']] as [number, string][],
  inc: [[50, '#EEEAFC'], [200, '#D2C8F5'], [500, '#A796E6'], [1000, '#6E56CF'], [1e9, '#3F2D8A']] as [number, string][],
};
const step = (get: any, R: [number, string][]): any => { const e: any[] = ['step', get, R[0][1]]; for (let i = 0; i < R.length - 1; i++) e.push(R[i][0], R[i + 1][1]); return e; };

/** Feature collections per model, built once. */
const cache = new WeakMap<Model, { b: any; grid: any }>();
function fcs(M: Model) {
  let c = cache.get(M);
  if (c) return c;
  const b = { type: 'FeatureCollection', features: M.B.map((x, i) => ({ type: 'Feature', id: i, geometry: x.geometry, properties: { h: x.h, src: x.src, ah: x.allowedH ?? 0, g: Math.max(x.h, x.allowedH ?? 0) } })) };
  const s = M.grid.size;
  const grid = { type: 'FeatureCollection', features: M.grid.cells.map((k) => ({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [k.ring] }, properties: { hoy: perHa(k.hoy, s), max: perHa(k.max, s), inc: perHa(k.max - k.hoy, s) } })) };
  cache.set(M, (c = { b, grid }));
  return c;
}

/** The building under a point, if the model has one there. */
export function buildingAt(M: Model | null | undefined, p: LngLat): Building | null {
  if (!M) return null;
  const e = 1e-6;
  return M.bins.query([p[0] - e, p[1] - e, p[0] + e, p[1] + e]).find((b) => inPoly(p, b.geometry)) ?? null;
}

const src = (map: MLMap, id: string) => map.getSource(id) as GeoJSONSource | undefined;
let lastModel: Model | null = null, lastShadow = '';

export const buildings3d: MapLayerModule = {
  id: 'buildings-3d', group: 'analysis', layerIds: ['b3-osm', 'b3-est', 'b3-ghost'],
  add(map) {
    map.addSource('b3', { type: 'geojson', data: EMPTY, attribution: 'Alturas estimadas: Google Open Buildings 2.5D Temporal y 3D-GloBFP (CC BY 4.0)' });
    const L = (id: string, filter: any, paint: any) => map.addLayer({ id, type: 'fill-extrusion', source: 'b3', minzoom: 13, filter, layout: { visibility: 'none' }, paint } as any);
    L('b3-osm', ['==', ['get', 'src'], 'osm'], { 'fill-extrusion-color': C.osm, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.95, 'fill-extrusion-vertical-gradient': true });
    L('b3-est', ['==', ['get', 'src'], 'estimado'], { 'fill-extrusion-color': C.est, 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-opacity': 0.9 });
    L('b3-ghost', ['>', ['get', 'ah'], ['+', ['get', 'h'], 0.5]], { 'fill-extrusion-color': C.ghost, 'fill-extrusion-base': ['get', 'h'], 'fill-extrusion-height': ['get', 'ah'], 'fill-extrusion-opacity': 0.16 });
  },
  update(map, s) {
    if (s.model && s.model !== lastModel) { lastModel = s.model; src(map, 'b3')?.setData(fcs(s.model).b); }
    const on = !!s.threeD;
    for (const id of this.layerIds) show(map, id, on);
    map.setPaintProperty('b3-ghost', 'fill-extrusion-opacity', s.scenario === 'hoy' ? 0.14 : 0.32);
  },
};

export const sunLayer: MapLayerModule = {
  id: 'sun', label: 'Sol', group: 'analysis', layerIds: ['sh-max', 'sh-hoy'],
  add(map) {
    map.addSource('sh-max', { type: 'geojson', data: EMPTY });
    map.addSource('sh-hoy', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'sh-max', type: 'fill', source: 'sh-max', layout: { visibility: 'none' }, paint: { 'fill-color': C.ghost, 'fill-opacity': 0.28, 'fill-antialias': false } });
    map.addLayer({ id: 'sh-hoy', type: 'fill', source: 'sh-hoy', layout: { visibility: 'none' }, paint: { 'fill-color': T.dark ? '#000' : C.shadow, 'fill-opacity': T.dark ? 0.6 : 0.42, 'fill-antialias': false } });
  },
  update(map, s) {
    const on = s.analysis === 'sol' && !!s.model;
    show(map, 'sh-hoy', on); show(map, 'sh-max', on && s.scenario !== 'hoy');
    if (!on) return;
    const key = [s.day, s.hour, s.scenario, s.model!.B.length, s.model!.count.estimado].join();
    if (key === lastShadow) return;
    lastShadow = key;
    // computed in the worker; a newer request (slider still moving) supersedes this one
    shadowsAsync(s.day ?? 'jun', s.hour ?? 9, s.scenario !== 'hoy').then((r) => {
      if (!r || lastShadow !== key) return;
      src(map, 'sh-hoy')?.setData(r.hoy);
      if (r.max) src(map, 'sh-max')?.setData(r.max);
    });
  },
};

let lastGrid: Model | null = null;
export const crowdLayer: MapLayerModule = {
  id: 'crowd', label: 'Densidad', group: 'analysis', layerIds: ['crowd-fill'],
  add(map) {
    map.addSource('crowd', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'crowd-fill', type: 'fill', source: 'crowd', layout: { visibility: 'none' }, paint: { 'fill-color': step(['get', 'hoy'], C.crowd), 'fill-opacity': 0.78, 'fill-outline-color': 'rgba(255,255,255,0.35)' } });
  },
  update(map, s) {
    const on = s.analysis === 'densidad' && !!s.model;
    show(map, 'crowd-fill', on);
    if (!on) return;
    if (s.model !== lastGrid) { lastGrid = s.model!; src(map, 'crowd')?.setData(fcs(s.model!).grid); }
    const k = s.scenario ?? 'hoy';
    map.setPaintProperty('crowd-fill', 'fill-color', k === 'inc' ? step(['get', 'inc'], C.inc) : step(['get', k], C.crowd));
  },
};

/** The building under the selected point, outlined, in every tab; and the one under the mouse. */
export const selection: MapLayerModule = {
  id: 'selection', group: 'context', layerIds: ['hov-line', 'sel-fill', 'sel-line'],
  add(map) {
    map.addSource('sel', { type: 'geojson', data: EMPTY });
    map.addSource('hov', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'hov-line', type: 'line', source: 'hov', minzoom: 15, paint: { 'line-color': T.ink, 'line-width': 1.6, 'line-opacity': 0.8 } });
    map.addLayer({ id: 'sel-fill', type: 'fill', source: 'sel', paint: { 'fill-color': C.sel, 'fill-opacity': 0.18 } });
    map.addLayer({ id: 'sel-line', type: 'line', source: 'sel', paint: { 'line-color': C.sel, 'line-width': 2.6 } });
  },
  update(map, s) {
    const b = s.cur ? buildingAt(s.model, s.cur.p) : null;
    src(map, 'sel')?.setData(b ? ({ type: 'Feature', geometry: b.geometry, properties: {} } as any) : EMPTY);
    show(map, 'sel-fill', !s.threeD);
  },
};

/** Hover outline, from the model (cheap: one bin lookup). */
export function hoverAt(map: MLMap, M: Model | null, p: LngLat | null) {
  const b = p ? buildingAt(M, p) : null;
  src(map, 'hov')?.setData(b ? ({ type: 'Feature', geometry: b.geometry, properties: {} } as any) : EMPTY);
  return b;
}

/** Totals for the dock: residents today and allowed. */
export function totals(M: Model) {
  let hoy = 0, max = 0;
  for (const c of M.grid.cells) { hoy += c.hoy; max += c.max; }
  return { hoy, max };
}
