// Plane geometry for drawing a closed line by hand. It knows nothing about buildings, screens or React.
export type Pt = [number, number];
const RAD = Math.PI / 180;

export const lengthOf = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** Square metres; positive when the ring runs counter-clockwise. */
export function signedArea(p: Pt[]): number { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
/** The point a flat cut-out of the ring would balance on. */
export function centre(p: Pt[]): Pt {
  const A = signedArea(p); if (Math.abs(A) < 1e-6) return p[0];
  const [ox, oy] = p[0]; let x = 0, y = 0;   // from the first corner, so far-off coordinates keep their precision
  for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ax = a[0] - ox, ay = a[1] - oy, bx = b[0] - ox, by = b[1] - oy, k = ax * by - bx * ay; x += (ax + bx) * k; y += (ay + by) * k; }
  return [ox + x / (6 * A), oy + y / (6 * A)];
}
const side = (a: Pt, b: Pt, c: Pt) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const cut = (a: Pt, b: Pt, c: Pt, d: Pt) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
/** Does the line run over itself? `closed` also counts the side from the last corner to the first. */
export function crosses(p: Pt[], closed: boolean): boolean {
  const n = closed ? p.length : p.length - 1;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) if (!(closed && i === 0 && j === n - 1) && cut(p[i], p[i + 1], p[j], p[(j + 1) % p.length])) return true;
  return false;
}
/** Pull the next corner onto a right or half-right angle, and to where the ring would close square.
 *  `grain` is the direction the first side leans to, in degrees; later sides follow the first one. */
export function snap(p: Pt[], q: Pt, grain?: number, within = 7, near = 1.5): Pt {
  if (!p.length) return q;
  const last = p[p.length - 1], len = lengthOf(last, q), base = p.length > 1 ? Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]) / RAD : grain;
  if (base === undefined || len < 0.5) return q;
  const turn = Math.atan2(q[1] - last[1], q[0] - last[0]) / RAD - base, step = Math.round(turn / 45) * 45;
  if (Math.abs(turn - step) > within) return q;
  const a = (base + step) * RAD, d: Pt = [Math.cos(a), Math.sin(a)], first = p[0], square = p.length > 1 ? (first[0] - last[0]) * d[0] + (first[1] - last[1]) * d[1] : 0;
  const l = Math.abs(square - len) < near && square > 1 ? square : len;
  return [last[0] + d[0] * l, last[1] + d[1] * l];
}
export type Fault = 'crossed' | 'small' | 'large';
export function faultOf(p: Pt[], min: number, max: number): Fault | null { const a = Math.abs(signedArea(p)); return crosses(p, true) ? 'crossed' : a < min ? 'small' : a > max ? 'large' : null; }
export const pairs = (r: number[]): Pt[] => Array.from({ length: r.length / 2 }, (_, i) => [r[i * 2], r[i * 2 + 1]]);
/** Flat and counter-clockwise, as every shape of the city is stored. */
export const ringOf = (p: Pt[]): number[] => (signedArea(p) < 0 ? [...p].reverse() : p).flat();
