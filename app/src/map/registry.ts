// Every map layer module, in drawing order. A new layer (3D buildings, an analysis) is a new module added here.
import type { Map as MLMap } from 'maplibre-gl';
import type { Dataset } from '../domain/types';
import { heights, zoneLines, zoning } from './layers/base';
import { boundary, dispute, tripoints } from './layers/borders';
import { newBuildings, osm, todo } from './layers/buildings';
import { buildings3d, crowdLayer, selection, sunLayer } from './layers/analysis';
import { changes, districts, ring, streetHighlight, streetLabels } from './layers/context';
import { trafficLayer } from './layers/traffic';
import type { MapLayerModule, MapViewState } from './types';

export const layers: MapLayerModule[] = [
  zoning, heights, crowdLayer, zoneLines, osm, todo, sunLayer, trafficLayer, newBuildings, streetHighlight, changes, districts, ring, selection, buildings3d, boundary, dispute, tripoints, streetLabels,
];
/** The base layers the toggle switches between, by mode. */
export const baseFor = (mode: 'z' | 'h') => (mode === 'z' ? zoning : heights);

export function addAll(map: MLMap, D: Dataset, s: MapViewState) { for (const l of layers) l.add(map, D, s); }
export function updateAll(map: MLMap, s: MapViewState) { for (const l of layers) l.update?.(map, s); }
