// Words and numbers that several parts of the page share. All copy is Spanish.
import { familyOf, type Family } from '../city/looks.ts';

export const FAMILY_NAME: Record<Family, string> = { low: 'Vivienda baja', mid: 'Vivienda media', high: 'Vivienda alta', shops: 'Comercio', public: 'Salud, escuelas y otros', open: 'Parque', other: 'Reglamento especial' };
export const num = (v: number) => Math.round(v).toLocaleString('es-PE'), tens = (v: number) => num(Math.round(v / 10) * 10), one = (v: number) => v.toLocaleString('es-PE', { maximumFractionDigits: 1 });
export const floorsText = (n: number) => `${n} ${n === 1 ? 'piso' : 'pisos'}`;
export type Rule = { z: string; d: string; tb?: number; tm?: number } | null;
export const zoneText = (r: Rule) => (r ? `${FAMILY_NAME[familyOf(r.z)]}, ${r.z}` : 'Sin zonificación en nuestros datos');
