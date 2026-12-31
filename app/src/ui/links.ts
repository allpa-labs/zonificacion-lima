import type { LngLat } from '../domain/types';

export const CERT_URL = 'https://www.gob.pe/23360-solicitar-certificado-de-parametros-urbanisticos';
export const TRANSP_URL = 'https://www.gob.pe/20399-solicitar-acceso-a-la-informacion-publica';
export const SUNARP_URL = 'https://www.gob.pe/institucion/sunarp/pages/50685-consultar-gratis-partidas-registrales';
export const osmWayURL = (id: string | number) => `https://www.openstreetmap.org/way/${id}`;
// openstreetmap.org passes editor options to iD only from the part after '#'
export const editURL = (id: string | number, mp?: string) =>
  `https://www.openstreetmap.org/edit?editor=id&way=${encodeURIComponent(id)}#hashtags=CuantosPisosLima&comment=${encodeURIComponent('Número de pisos (building:levels) contado en el lugar o en fotos de Mapillary')}${mp ? `&photo_overlay=mapillary&photo=mapillary/${encodeURIComponent(mp)}` : ''}`;
export const photoURL = (mp: string, mx?: number) => `https://www.mapillary.com/app/?pKey=${encodeURIComponent(mp)}&focus=photo${mx != null ? `&x=${mx}&y=0.4` : ''}`;
export const waybackURL = (p: LngLat) => `https://livingatlas.arcgis.com/wayback/#mapCenter=${p[0].toFixed(5)}%2C${p[1].toFixed(5)}%2C18`;
export const noteURL = (p: LngLat) => `https://www.openstreetmap.org/note/new#map=19/${p[1].toFixed(6)}/${p[0].toFixed(6)}`;
/** The 3D model on a place: as it is, with everything zoning allows, or trying a building of so many floors. */
export const altoURL = (p: [number, number], o: { name?: string | null; floors?: number; grown?: boolean } = {}) =>
  `./modelo.html?p=${p[0].toFixed(5)},${p[1].toFixed(5)}${o.floors ? `&f=${o.floors}` : ''}${o.grown ? '&g=100' : ''}${o.name ? `&n=${encodeURIComponent(o.name)}` : ''}`;
/** Most floors the 3D model tries. */
export const ALTO_MOST = 30;
