// Map and chart colours. Heights read in one teal ramp (lighter = lower). Zone colours keep residential in
// teals, commerce in blues and public uses in their own light tints, so no zone can be mistaken for the
// selection (blue outline) or for what the rules would allow (violet).
export const ZC: Record<string, string> = {
  RDB: '#DCEFEA', RDM: '#B5DDD3', RDA: '#7FC2B4', RDMA: '#3E9C8E', VT: '#D5E6CF', CV: '#D3E2F4', CZ: '#9DBDE6', CM: '#5B8BC9', 'ZONA 1': '#3A6BA8', 'ZONA 2': '#3A6BA8', CIN: '#3A6BA8',
  E1: '#F1E6B8', E2: '#ECDB98', E3: '#E3CB78', E4: '#E3CB78', H2: '#F3D3D3', H3: '#EBB9B9', H4: '#DE9E9E', OU: '#D9DBDF', ZRP: '#C8E2BE', ZR: '#C8E2BE', ZRE: '#E4E6EA', 'ZTE-2': '#E2EAC6',
};
export const ZLEG: [string, string][] = [['RDB', 'Res. densidad baja'], ['RDM', 'Res. densidad media'], ['RDA', 'Res. densidad alta'], ['RDMA', 'Res. muy alta'], ['CV', 'Comercio vecinal'], ['CZ', 'Comercio zonal'], ['CM', 'Comercio metropolitano'], ['E2', 'Educación'], ['H3', 'Salud'], ['ZRP', 'Parque'], ['OU', 'Otros usos'], ['ZRE', 'Reglamentación especial']];
/** Height buckets: [upper bound, colour, label]. */
export const HB: [number, string, string][] = [[3, '#E3F2EF', '1–3'], [5, '#B8E0D7', '4–5'], [8, '#83C7B9', '6–8'], [12, '#4AA595', '9–12'], [20, '#21807A', '13–20'], [999, '#0E5653', '21 o más']];
/** The same ramp for the dark map: darker = lower, so the tallest still stand out. */
export const HB_DARK = ['#1D3431', '#234A44', '#2B655B', '#358476', '#4FA595', '#8FD0C1'];
export const FORMULA_COLOR = '#C9D3DE';
export const NO_DATA_COLOR = '#E4E6EA';
/** Selection, allowed and alert, for inline styles in the panel (the CSS uses the tokens). */
export const SEM = { here: 'var(--here)', allowed: 'var(--allowed)', alert: 'var(--alert)', warn: 'var(--warn)', ink: 'var(--text)' };
