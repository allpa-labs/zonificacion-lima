import type { Map as MLMap, SourceSpecification } from 'maplibre-gl';

/** GeoJSON without the bounding boxes the engine adds to every feature. */
export const strip = (g: { features: any[] }) => ({ type: 'FeatureCollection' as const, features: g.features.map((f) => ({ type: 'Feature' as const, geometry: f.geometry, properties: f.properties })) });
export const EMPTY = { type: 'FeatureCollection' as const, features: [] as any[] };
export function ensureSource(map: MLMap, id: string, src: () => SourceSpecification) {
  if (!map.getSource(id)) map.addSource(id, src());
}
export const show = (map: MLMap, id: string, on: boolean) => map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
