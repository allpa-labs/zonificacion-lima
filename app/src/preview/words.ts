// Words and numbers that several parts of the page share. All copy is Spanish.
import { familyOf, type Family } from '../city/looks.ts';

export const FAMILY_NAME: Record<Family, string> = { low: 'Vivienda baja', mid: 'Vivienda media', high: 'Vivienda alta', shops: 'Comercio', public: 'Salud, escuelas y otros', open: 'Parque', other: 'Reglamento especial' };
export const num = (v: number) => Math.round(v).toLocaleString('es-PE'), tens = (v: number) => num(Math.round(v / 10) * 10), one = (v: number) => v.toLocaleString('es-PE', { maximumFractionDigits: 1 });
export const floorsText = (n: number) => `${n} ${n === 1 ? 'piso' : 'pisos'}`;
export type Rule = { z: string; d: string; tb?: number; tm?: number; /** the limit is our estimate */ e?: 1; /** its rules are not written down */ x?: 1 } | null;
export const zoneText = (r: Rule) => (r ? `${FAMILY_NAME[familyOf(r.z)]}, ${r.z}` : 'Sin zonificación en nuestros datos');
export const list = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} y ${names.at(-1)}` : names[0]);
const SIDES = ['al este', 'al noreste', 'al norte', 'al noroeste', 'al oeste', 'al suroeste', 'al sur', 'al sureste'];
/** Radians from the east, counter-clockwise, as a side of the compass. */
export const sideText = (angle: number) => SIDES[(Math.round(angle / (Math.PI / 4)) + 8) % 8];
/** How far and on which side a neighbour stands. */
export const nextText = (s: { metres: number; angle: number }) => (s.metres < 2 ? `Pegado ${sideText(s.angle)}` : `A ${num(s.metres)} m ${sideText(s.angle)}`);
/** One decimal, and the word for hours. */
export const hoursText = (v: number) => `${one(v)} h`;
