// What is particular to this city. Another one needs its own version of this file, its tiles and its rules.


/** Districts whose rules are written down. Others appear at the edges and are only drawn. */
export const COVERED = ['San Isidro', 'Jesús María', 'Magdalena del Mar'];
/** Starting points, in longitude and latitude so they survive a change of grid. */
export const PLACES: { n: string; d: string; at: [lng: number, lat: number] }[] = [
  { n: 'Residencial San Felipe', d: 'Jesús María', at: [-77.0527, -12.0885] },
  { n: 'Campo de Marte', d: 'Jesús María', at: [-77.0405, -12.0715] },
  { n: 'El Olivar', d: 'San Isidro', at: [-77.0345, -12.1010] },
  { n: 'Centro financiero', d: 'San Isidro', at: [-77.0225, -12.0955] },
  { n: 'Jirón San Martín', d: 'Magdalena del Mar', at: [-77.0675, -12.0905] },
];
/** Links to other places in the world are mistakes. West, south, east, north. */
export const BOX: [number, number, number, number] = [-77.3, -12.5, -76.7, -11.7];
