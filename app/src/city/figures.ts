// Drawings of a neighbourhood made of the same tiles as the model. Each function takes data and returns an SVG string, so
// the page, a report and a print sheet share one drawing. Text is left to the caller: figures carry no language.
import type { Family } from './looks.ts';
import { FLOOR, How, type Building } from './types.ts';

const LOST = '#3a4270', GRID = '#cdb9a0';
/** Height classes: upper floor of each, and its colour. Size says the same thing, so colour is never alone. */
export const CLASSES: { to: number; c: string }[] = [{ to: 2, c: '#a9aca0' }, { to: 5, c: '#6f9a3c' }, { to: 9, c: '#2f8199' }, { to: 15, c: '#1f4f45' }, { to: Infinity, c: '#c2492b' }];
export const classOf = (floors: number) => CLASSES.findIndex((c) => floors <= c.to);
const f1 = (v: number) => (Math.round(v * 10) / 10).toString();
const circle = (x: number, y: number, r: number, c: string, a = 1, k = '') => `<circle${k && ` class="${k}"`} cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}"${a < 1 ? ` fill-opacity="${a}"` : ''}/>`;
export const floorsOf = (h: number) => Math.max(1, Math.round(h / FLOOR));
/** Only buildings whose height someone counted or a satellite estimated. The rest are drawn in the model but never counted. */
export const measured = (b: Building) => b.how !== How.unknown;

export interface Mix { now: number; allowed: number }
/** A hundred points that stand for a group: the buildings at every hundredth, from the lowest to the tallest. */
export function hundred(list: Building[]): Mix[] {
  const s = list.map((b) => ({ now: floorsOf(b.h), allowed: floorsOf(b.allowed) })).sort((a, b) => a.now - b.now || a.allowed - b.allowed);
  return s.length ? Array.from({ length: 100 }, (_, i) => s[Math.floor(((i + 0.5) * s.length) / 100)]) : [];
}
/** Place of each hundredth on the lattice: scattered, and the same in every drawing so a point can be followed across. */
const SCATTER = (() => { const o = Array.from({ length: 100 }, (_, i) => i); let s = 11; for (let i = 99; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [o[i], o[j]] = [o[j], o[i]]; } return o; })();
export function lattice(m: Mix[], kind: 'now' | 'allowed', step = 20): string {
  const w = step * 10, at = (i: number) => (i + 0.5) * step, k = step * 0.145, back: string[] = [], front: string[] = [];
  let g = ''; for (let i = 0; i < 10; i++) g += `M${at(i)} 0V${w}M0 ${at(i)}H${w}`;
  m.forEach((p, i) => {
    const x = at(SCATTER[i] % 10), y = at(Math.floor(SCATTER[i] / 10)), c = CLASSES[classOf(p.now)].c, r = Math.sqrt(p.now) * k, group = `k${classOf(kind === 'allowed' ? p.allowed : p.now)}`;   // the class it is counted in
    if (kind === 'allowed' && p.allowed > p.now) back.push(circle(x, y, Math.sqrt(p.allowed) * k, CLASSES[classOf(p.allowed)].c, 0.5, group));
    front.push(circle(x, y, r, c, 1, group));
  });
  return `<svg viewBox="${-step * 0.2} ${-step * 0.2} ${w + step * 0.4} ${w + step * 0.4}" overflow="visible"><path d="${g}" stroke="${GRID}" stroke-width="${step * 0.035}" fill="none"/>${back.join('')}${front.join('')}</svg>`;
}

export const FAMILY_HUE: Record<Family, string> = { low: '#a9ad3f', mid: '#3f9170', high: '#1f5148', shops: '#dca62f', public: '#8878c2', open: '#8ca67e', other: '#a8aca4' };

/** The buildings in the order the threads are drawn. */
export const threadOrder = (list: Building[]) => list.filter((b) => b.sun && b.sun.now > 0).sort((a, b) => a.sun!.now - b.sun!.now);
/** Every building as one point, the sun its walls get today. With `then`, a thread hangs from it down to what is left at the zoning height. */
export function threads(list: Building[], w: number, h: number, then: boolean): string {
  const s = threadOrder(list).map((b) => b.sun!), top = 7, Y = (v: number) => h - (Math.min(top, v) / top) * h, X = (i: number) => ((i + 0.5) / s.length) * w;
  let loss = '', a = '', b = ''; const bw = Math.min(2, (w / s.length) * 0.5);
  s.forEach((v, i) => { const x = f1(X(i)); const falls = then && v.now - v.then > 0.05; if (falls) loss += `M${x} ${f1(Y(v.now))}V${f1(Y(v.then))}`; a += circle(X(i), Y(v.now), 1.1, '#e2ab2f'); if (falls) b += circle(X(i), Y(v.then), 1.1, LOST); });
  const grid = [0, 2, 4, 6].map((v) => `M0 ${f1(Y(v))}H${w}`).join('');
  return `<svg viewBox="0 -4 ${w} ${h + 8}" overflow="visible"><path d="${grid}" stroke="${GRID}" stroke-width=".6"/><path d="${loss}" stroke="${LOST}" stroke-opacity=".45" stroke-width="${f1(bw)}"/>${a}${b}</svg>`;
}
