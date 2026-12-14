// Límites tab: points along district borders, the disputed San Isidro–Magdalena line, and three-district corners.
import { T } from '../theme';
import type { MapLayerModule } from '../types';
import { EMPTY, show } from './util';

const onBorders = (map: any, id: string, view: string) => show(map, id, view === 'bordes');

export const boundary: MapLayerModule = {
  id: 'boundary', group: 'context', layerIds: ['b-pt'],
  add(map, D) {
    map.addSource('b', { type: 'geojson', data: D.boundary as any });
    map.addLayer({ id: 'b-pt', type: 'circle', source: 'b', paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 2.5, 16, 6],
      'circle-color': ['case', ['all', ['has', 't_a'], ['has', 't_b']], ['case', ['>=', ['abs', ['-', ['get', 't_a'], ['get', 't_b']]], 2], '#d6127e', ['get', 'rulebook_differs'], T.ink, '#9aa6ab'], ['get', 'rulebook_differs'], T.ink, '#9aa6ab'],
      'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });
  },
  update(map, s) { onBorders(map, 'b-pt', s.view); },
};
export const dispute: MapLayerModule = {
  id: 'dispute', group: 'context', layerIds: ['disp-l'],
  add(map, D) {
    map.addSource('disp', { type: 'geojson', data: { type: 'Feature', geometry: D.whatif.line, properties: {} } });
    map.addLayer({ id: 'disp-l', type: 'line', source: 'disp', layout: { visibility: 'none' }, paint: { 'line-color': '#d6127e', 'line-width': 14, 'line-opacity': 0.4 } }, 'd-line');
  },
  update(map, s) { onBorders(map, 'disp-l', s.view); },
};
export const tripoints: MapLayerModule = {
  id: 'tripoints', group: 'context', layerIds: ['tri-ring-l', 'tri-pt'],
  add(map, D) {
    map.addSource('tri', { type: 'geojson', data: { type: 'FeatureCollection', features: D.tripoints.map((t, i) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [t.lon, t.lat] }, properties: { i } })) } });
    map.addSource('tri-ring', { type: 'geojson', data: EMPTY });
    map.addLayer({ id: 'tri-ring-l', type: 'line', source: 'tri-ring', layout: { visibility: 'none' }, paint: { 'line-color': T.ink, 'line-width': 2, 'line-dasharray': [2, 1] } });
    map.addLayer({ id: 'tri-pt', type: 'circle', source: 'tri', layout: { visibility: 'none' }, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 6, 16, 11], 'circle-color': T.land, 'circle-stroke-color': T.ink, 'circle-stroke-width': 3 } });
  },
  update(map, s) { onBorders(map, 'tri-ring-l', s.view); onBorders(map, 'tri-pt', s.view); },
};
