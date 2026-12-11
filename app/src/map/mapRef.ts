// The one MapLibre map and its geolocate control, for panels that move the map (lists, search, share links).
import type { GeolocateControl, Map as MLMap } from 'maplibre-gl';

export const mapRef: { current: MLMap | null; geo: GeolocateControl | null } = { current: null, geo: null };

if (import.meta.env.DEV && typeof window !== 'undefined') (window as any).__mapRef = mapRef;
