// Streets, zoning changes, district lines and the 250 m ring around the selected point.
import { T } from '../theme';
import type { MapLayerModule } from '../types';
import { EMPTY, show, strip } from './util';

const ABR: [RegExp, string][] = [[/^Avenida /, 'Av. '], [/^Jirón /, 'Jr. '], [/^Calle /, 'Ca. '], [/^Pasaje /, 'Psje. '], [/^Prolongación /, 'Prol. ']];

/** Highlight of the street picked in the search box (filter set by the search). */
export const streetHighlight: MapLayerModule = {
  id: 'street-highlight', group: 'context', layerIds: ['st-hl'],
  add(map, D) {
    map.addSource('st', { type: 'geojson', data: { type: 'FeatureCollection', features: D.streets.features.map((f) => ({ type: 'Feature', geometry: f.geometry, properties: { n: f.properties.n, l: ABR.reduce((t, [a, b]) => t.replace(a, b), f.properties.n) } })) } as any });
    map.addLayer({ id: 'st-hl', type: 'line', source: 'st', filter: ['==', ['get', 'n'], ''], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': T.here, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 4, 17, 12], 'line-opacity': 0.3 } });
  },
};
export const changes: MapLayerModule = {
  id: 'changes', group: 'context', layerIds: ['ch-line'],
  add(map, D) {
    map.addSource('ch', { type: 'geojson', data: strip(D.changes) });
    map.addLayer({ id: 'ch-line', type: 'line', source: 'ch', paint: { 'line-color': T.ink2, 'line-width': 1.2, 'line-dasharray': [1, 1.5] } });
  },
};
export const districts: MapLayerModule = {
  id: 'districts', group: 'context', layerIds: ['d-line'],
  add(map, D) {
    map.addSource('d', { type: 'geojson', data: strip(D.districts) });
    map.addLayer({ id: 'd-line', type: 'line', source: 'd', paint: { 'line-color': T.ink2, 'line-width': 1.8, 'line-dasharray': [3, 2] } });
  },
};
export const ring: MapLayerModule = {
  id: 'ring', group: 'context', layerIds: ['ring-l'],
  add(map) {
    map.addSource('ring', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'ring-l', type: 'line', source: 'ring', paint: { 'line-color': T.here, 'line-width': 1.6, 'line-dasharray': [2, 2] } });
  },
  update(map, s) { show(map, 'ring-l', s.view === 'vecinos'); },
};
export const streetLabels: MapLayerModule = {
  id: 'street-labels', group: 'context', layerIds: ['st-lab'],
  add(map) {
    map.addLayer({ id: 'st-lab', type: 'symbol', source: 'st', minzoom: 15,
      layout: { 'symbol-placement': 'line', 'text-field': ['get', 'l'], 'text-font': ['OpenSansSemibold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 11, 18, 14], 'text-max-angle': 35, 'symbol-spacing': 320, 'text-padding': 6, 'text-letter-spacing': 0.02 },
      paint: { 'text-color': T.ink, 'text-halo-color': T.halo, 'text-halo-width': 2, 'text-halo-blur': 0.5 } });
  },
};
