import { describe, expect, it } from 'vitest';
import { along, chains, layout, type View } from '../src/city/names.ts';

const street = (n: string, c: string, ...p: number[]) => ({ n, c, p });
/** Looking straight down on 0,0: a screen of 1000 by 800, `scale` pixels to the metre. */
const view = (scale: number, more: Partial<View> = {}): View => ({ screen: (x, y) => [500 + x * scale, 400 - y * scale], clear: () => true, scale, free: [0, 0, 1000, 800], width: () => 100, height: () => 12, focus: [0, 0], reach: 5000, ...more });
const grid = chains([
  street('Avenida A', 'primary', -400, 0, 0, 0), street('Avenida A', 'primary', 400, 0, 0, 0),
  street('Calle B', 'residential', 60, -300, 60, 300), street('Calle C', 'tertiary', -90, -300, -90, 300),
]);
const said = (v: View, before = layout(grid, v)) => before.map((k) => k.n);

describe('street names', () => {
  it('joins the pieces of a street across tiles, whichever way they were drawn', () => {
    const a = grid.find((c) => c.n === 'Avenida A')!; expect(a.at.at(-1)).toBe(800); expect(along(a, 400)).toEqual([0, 0]);
    expect(chains([street('X', 'primary', 0, 0, 100, 0), street('X', 'primary', 100, 0, 100, 100)])).toHaveLength(2);   // a right angle is another line
  });
  it('writes avenues from afar and more streets as the reader comes closer', () => {
    expect(new Set(said(view(0.7)))).toEqual(new Set(['Avenida A'])); expect(new Set(said(view(1.1)))).toEqual(new Set(['Avenida A', 'Calle C'])); expect(new Set(said(view(2)))).toEqual(new Set(['Avenida A', 'Calle B', 'Calle C']));
  });
  it('never lets two names touch, nor a name leave the free part of the screen', () => {
    const v = view(2, { free: [100, 100, 700, 700] }), o = layout(grid, v), pts = o.map((k) => Array.from({ length: 21 }, (_, i) => v.screen(k.a[0] + ((k.b[0] - k.a[0]) * i) / 20, k.a[1] + ((k.b[1] - k.a[1]) * i) / 20)));
    pts.forEach((p, i) => { for (const [x, y] of p) { expect(x >= 100 && x <= 700 && y >= 100 && y <= 700).toBe(true); for (const q of pts.slice(i + 1)) for (const [a, b] of q) expect(Math.hypot(a - x, b - y)).toBeGreaterThan(12); } });
  });
  it('writes nothing under a control', () => {
    const v = view(2, { covered: [[0, 380, 1000, 420]] }); expect(said(v)).not.toContain('Avenida A'); expect(said(v)).toContain('Calle C');
  });
  it('keeps a name where it was when the view moves a little', () => {
    const one = layout(grid, view(2)), two = layout(grid, view(2.05, { screen: (x, y) => [480 + x * 2.05, 390 - y * 2.05] }), one);
    for (const k of two) if (one.some((q) => q.n === k.n)) expect(one.some((q) => q.n === k.n && Math.hypot(q.x - k.x, q.y - k.y) < 1)).toBe(true);
  });
  it('leaves out streets behind buildings, short streets, and writes the one pointed at from any distance', () => {
    expect(said(view(2, { clear: (x) => Math.abs(x - 60) > 1 }))).not.toContain('Calle B');
    expect(layout(chains([street('Corta', 'primary', 0, 0, 20, 0)]), view(2))).toEqual([]);
    expect(said(view(0.7, { first: 'Calle B' }))[0]).toBe('Calle B');
  });
});
