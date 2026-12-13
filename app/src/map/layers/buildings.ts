// OpenStreetMap buildings: outlines with floors, the "no floors yet" list, and satellite-flagged new buildings.
import { T } from '../theme';
import type { MapLayerModule } from '../types';
import { EMPTY, show, strip } from './util';

export const osm: MapLayerModule = {
  id: 'osm', group: 'context', layerIds: ['osm-l'],
  add(map, D) {
    map.addSource('osm', { type: 'geojson', data: strip(D.osm) });
    map.addLayer({ id: 'osm-l', type: 'line', source: 'osm', minzoom: 15, paint: { 'line-color': T.ink, 'line-width': ['interpolate', ['linear'], ['get', 'lv'], 1, 0.4, 10, 1, 25, 2], 'line-opacity': 0.55 } });
  },
  update(map, s) { map.setPaintProperty('osm-l', 'line-opacity', s.view === 'mapear' ? 0.9 : 0.55); },
};

export const todo: MapLayerModule = {
  id: 'todo', group: 'context', layerIds: ['todo-l'],
  add(map, D, s) {
    map.addSource('todo', { type: 'geojson', data: (D.todo as any) ?? EMPTY });
    map.addLayer({ id: 'todo-l', type: 'line', source: 'todo', minzoom: 14, layout: { visibility: s.view === 'mapear' ? 'visible' : 'none' },
      paint: { 'line-color': ['match', ['get', 'pr'], 1, '#d6127e', 2, '#c77d1a', '#8f9a9f'], 'line-width': ['match', ['get', 'pr'], 1, 2.2, 2, 1.4, 0.6], 'line-opacity': ['match', ['get', 'pr'], 3, 0.6, 0.95] } });
  },
  update(map, s) { show(map, 'todo-l', s.view === 'mapear'); },
};

export const newBuildings: MapLayerModule = {
  id: 'new-buildings', group: 'context', layerIds: ['nw-pt'],
  add(map, D, s) {
    const N: any[] = (D.mapping && D.mapping.nuevos) || [];
    map.addSource('nw', { type: 'geojson', attribution: 'Cambios: datos modificados de Copernicus Sentinel-2',
      data: { type: 'FeatureCollection', features: N.map((n) => ({ type: 'Feature', properties: { t: n.t }, geometry: { type: 'Point', coordinates: [n.lon, n.lat] } })) } });
    map.addLayer({ id: 'nw-pt', type: 'circle', source: 'nw', layout: { visibility: s.view === 'mapear' ? 'visible' : 'none' },
      paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, 3.5, 16, 8], 'circle-color': ['match', ['get', 't'], 'sombra', '#d6127e', 'rgba(0,0,0,0)'], 'circle-stroke-color': '#d6127e', 'circle-stroke-width': 2 } });
  },
  update(map, s) { show(map, 'nw-pt', s.view === 'mapear'); },
};
