// The published changes of zoning: what scripts/cambios.ts writes and the pages read.
import { familyOf } from '../city/looks.ts';
import { FAMILY_NAME } from './words.ts';

export interface ChangeNote {
  titulo: string; /** day it was published */ publicada?: string; /** its official text */ oficial?: string;
  /** what the ordinance says, in our words, and what we could not read */ dice: string[]; falta?: string; /** what the district says of it, and who reports that */ postura?: string;
  prensa?: { medio: string; url: string }[];
  /** volumes to imagine it: longitude, latitude, width, depth in metres and turn in degrees */
  ejemplo?: { pisos: number; nota: string; torres: [number, number, number, number, number][] };
}
export interface Change { id: string; num: string; year: number; district: string; from?: string; to?: string; what?: string; /** the street closest to its middle */ near?: string; /** one ring per block, longitude and latitude */ rings: [number, number][][]; url?: string; note?: ChangeNote; /** first day on our list */ seen: string }

let asked: Promise<Change[]> | undefined;
/** Asked once; a failed load is tried again next time. */
export const loadChanges = (base = './data/'): Promise<Change[]> => (asked ??= fetch(`${base}cambios.json`).then((r) => { if (!r.ok) throw new Error(`cambios.json: ${r.status}`); return r.json() as Promise<Change[]>; }).catch((e) => { asked = undefined; throw e; }));

/** Zone codes in everyday words. Two codes of one family keep their code, or the change would read as none. */
export function changeName(c: Change): string {
  if (c.note) return c.note.titulo; if (!c.from) return c.near ? `${c.near}: ${c.what!.charAt(0).toLowerCase()}${c.what!.slice(1)}` : c.what!;
  const a = FAMILY_NAME[familyOf(c.from)], b = FAMILY_NAME[familyOf(c.to)];
  return a === b ? `${a}: ${c.from} a ${c.to}` : `De ${a.toLowerCase()} a ${b.toLowerCase()}`;
}
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const dayText = (d: string) => { const [y, m, k] = d.split('-').map(Number); return `${k} de ${MONTHS[m - 1]} de ${y}`; };
export const whenText = (c: Change) => (c.note?.publicada ? dayText(c.note.publicada) : String(c.year));
export const middleOf = (c: Change): [number, number] => { const all = c.rings.flat(), x = all.map((p) => p[0]), y = all.map((p) => p[1]); return [(Math.min(...x) + Math.max(...x)) / 2, (Math.min(...y) + Math.max(...y)) / 2]; };
/** Metres from a point to the closest block of a change, near enough for a list. */
export const metresTo = (c: Change, [lng, lat]: [number, number]) => Math.min(...c.rings.map((r) => { const n = r.length, x = r.reduce((a, p) => a + p[0], 0) / n, y = r.reduce((a, p) => a + p[1], 0) / n; return Math.hypot((x - lng) * 108851, (y - lat) * 110600); }));
