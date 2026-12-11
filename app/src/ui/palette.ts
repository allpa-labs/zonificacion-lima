// Map and chart colours (unchanged from the old page).
export const ZC: Record<string, string> = {
  RDB: '#f3d9a4', RDM: '#e8b468', RDA: '#d4893a', RDMA: '#a8551b', VT: '#e6c9a8', CV: '#f2a7a0', CZ: '#d9645a', CM: '#a8323a', 'ZONA 1': '#7a2a4a', 'ZONA 2': '#7a2a4a', CIN: '#7a2a4a',
  E1: '#a9cddd', E2: '#86b6cc', E3: '#5f9cba', E4: '#5f9cba', H2: '#b7c7e8', H3: '#8fa6d8', H4: '#6b86c4', OU: '#c9c4b5', ZRP: '#9fcf8f', ZR: '#9fcf8f', ZRE: '#d9cfe8', 'ZTE-2': '#c9d6a3',
};
export const ZLEG: [string, string][] = [['RDB', 'Res. densidad baja'], ['RDM', 'Res. densidad media'], ['RDA', 'Res. densidad alta'], ['RDMA', 'Res. muy alta'], ['CV', 'Comercio vecinal'], ['CZ', 'Comercio zonal'], ['CM', 'Comercio metropolitano'], ['E2', 'Educación'], ['H3', 'Salud'], ['ZRP', 'Parque'], ['OU', 'Otros usos'], ['ZRE', 'Reglamentación especial']];
/** Height buckets: [upper bound, colour, label]. */
export const HB: [number, string, string][] = [[3, '#f6e7b8', '1–3'], [5, '#f0c27a', '4–5'], [8, '#e08a4a', '6–8'], [12, '#c2453f', '9–12'], [20, '#8a1f4f', '13–20'], [999, '#4a1240', '21 o más']];
export const FORMULA_COLOR = '#b9a7c9';
export const NO_DATA_COLOR = '#e7e5dc';
