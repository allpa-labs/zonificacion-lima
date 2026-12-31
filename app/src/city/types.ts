// The city as files. scripts/build_city_tiles.py writes them, scripts/city-facts.ts measures them, the 3D scene reads them.
// Any host that serves these three URLs can feed the scene: GitHub Pages today, a tile server or a bucket later.
//   index.json         CityIndex
//   t/<x>_<y>.json     RawTile   geometry and rules
//   f/<x>_<y>.json     RawFacts  what was measured on that geometry
export const VERSION = 1;

export interface CityIndex {
  v: number;
  /** longitude and latitude of metre 0,0, and metres per degree */
  origin: [number, number];
  scale: [number, number];
  /** tile side in metres */
  size: number;
  built: string;
  /** box of each district in metres: west, south, east, north */
  districts: Record<string, [number, number, number, number]>;
  how: { counted: number; estimated: number; unknown: number };
  /** people for each home of our estimate, so the districts add up to the census */
  people?: number;
  /** x, y, number of buildings */
  tiles: [number, number, number][];
}

/** How a height is known: counted on OpenStreetMap, estimated by satellite, or unknown (drawn at two floors). */
export const How = { counted: 0, estimated: 1, unknown: 2 } as const;
export type How = (typeof How)[keyof typeof How];

/** Flat rings, x,y,x,y. In files: whole decimetres from the tile corner. In memory: metres on the city grid. */
export interface Shape { r: number[]; i?: number[][] }
export interface RawBuilding extends Shape {
  s: How;
  /** height, decimetres */
  h: number;
  /** zone code; floors on an ordinary lot; most floors any lot reaches, when that differs */
  z?: string; tb?: number; tm?: number;
  /** from scripts/city-law.ts: floors that fit on the lot it seems to have, when not tb; 1 where tb is our estimate; 1 where the district's rules are not written down */
  g?: number; e?: 1; x?: 1;
  /** its OpenStreetMap way; a street photo that shows it; 1 where the satellite sees something tall and nobody has counted */
  o?: number; p?: Photo; q?: 1;
}
/** Mapillary id, year and month, and where in the photo it stands: 0 left to 1 right. */
export type Photo = [id: string, date: string, x?: number];
export interface Street { c: string; n?: string; /** 1 where cars may only drive it the way it is drawn */ o?: 1; p: number[]; /** per leg, homes that leave through it on their way to an avenue: today, and what zoning would add */ today?: number[]; added?: number[] }
export interface Green extends Shape { k: string }
export interface Zone extends Shape { z: string; d: string; tb?: number; tm?: number; e?: 1; x?: 1 }
export interface RawTile { b: RawBuilding[]; r: Street[]; g: Green[]; z: Zone[]; t: number[] }

/** Cells per tile side in the facts: 25 m on 200 m tiles. */
export const CELLS = 8;
export interface RawFacts {
  /** per building, same order as the tile: tenths of an hour of clear-sky sun on its walls today, with every
   *  building at its zoning height, and the most any one wall loses */
  b: [number, number, number][];
  /** per cell, row by row from the south-west: tenths of floors today and allowed, percent built, tenths of an hour
   *  of sun on the open ground today and allowed (-1 where there is no open ground) */
  c: [number, number, number, number, number][];
  /** per street, same order as the tile, and per leg: homes added that would drive through it to reach an avenue.
   *  An empty list where nothing would. */
  r: number[][];
  /** the same for the homes that stand there today */
  n?: number[][];
}

export interface Building extends Shape {
  how: How;
  /** metres today, and once built up to what zoning allows */
  h: number; allowed: number;
  zone?: string; floorsAllowed?: number; floorsMost?: number;
  /** floors it could reach on the lot it seems to have, without joining another */
  fits?: number; /** its limit is our estimate */ guessed?: boolean; /** its district's rules are not written down */ uncoded?: boolean;
  area: number;
  osm?: number; photo?: Photo; /** to be counted before the others */ first?: boolean; /** counted by this reader, kept in this browser */ mine?: boolean;
  sun?: { now: number; then: number; lost: number };
}
export interface Tile { x: number; y: number; buildings: Building[]; streets: Street[]; greens: Green[]; zones: Zone[]; trees: number[]; facts: RawFacts | null }

export const FLOOR = 3;
