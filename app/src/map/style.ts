import { T } from './theme';
import type { StyleSpecification } from 'maplibre-gl';

/** No basemap: a plain background, and street-name glyphs served from ./fonts (Latin-1 only). */
export const baseStyle = (here: string): StyleSpecification => ({
  version: 8,
  glyphs: here + 'fonts/{fontstack}/{range}.pbf',
  sources: {},
  layers: [{ id: 'bg', type: 'background', paint: { 'background-color': T.land } }],
});
export const MAP_LOCALE = {
  'GeolocateControl.FindMyLocation': 'Mi ubicación', 'GeolocateControl.LocationNotAvailable': 'Ubicación no disponible',
  'NavigationControl.ZoomIn': 'Acercar', 'NavigationControl.ZoomOut': 'Alejar', 'AttributionControl.ToggleAttribution': 'Créditos del mapa',
};
export const ATTRIBUTION = 'Zonificación y alturas: IMP/MML · Calles y edificios: © OpenStreetMap';
