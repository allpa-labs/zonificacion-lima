// The piece of city that shares one rule: a zone polygon, put back together where the tiles cut it. Pure.
import { inShape } from './light.ts';
import type { Building, Tile, Zone } from './types.ts';

/** Metres: tiles round to the decimetre, and their cuts are straight. */
const EDGE = 0.16;
type Cut = { line: string; a: number; b: number };
/** The sides of a piece that lie on a tile border: where its other half begins. */
function cuts(z: Zone, size: number): Cut[] {
  const out: Cut[] = [], on = (v: number) => Math.abs(v - Math.round(v / size) * size) < EDGE;
  for (let i = 0, n = z.r.length; i < n; i += 2) {
    const x = z.r[i], y = z.r[i + 1], u = z.r[(i + 2) % n], v = z.r[(i + 3) % n];
    if (Math.abs(x - u) < EDGE && on(x)) out.push({ line: `x${Math.round(x / size)}`, a: Math.min(y, v), b: Math.max(y, v) });
    else if (Math.abs(y - v) < EDGE && on(y)) out.push({ line: `y${Math.round(y / size)}`, a: Math.min(x, u), b: Math.max(x, u) });
  }
  return out;
}
const same = (a: Zone, b: Zone) => a.z === b.z && a.d === b.d && a.tb === b.tb && a.tm === b.tm;
/** The zone at a point, in all its pieces. Empty where there is no zoning. */
export function blockAt(tiles: Tile[], size: number, x: number, y: number): Zone[] {
  const all = tiles.flatMap((t) => t.zones), first = all.find((z) => inShape(z, x, y)); if (!first) return [];
  const twins = all.filter((z) => z !== first && same(z, first)).map((z) => ({ z, c: cuts(z, size) })).filter((k) => k.c.length), found = [first], queue = [cuts(first, size)];
  for (let c = queue.pop(); c; c = queue.pop()) for (const t of twins) {
    if (found.includes(t.z) || !t.c.some((p) => c!.some((q) => p.line === q.line && Math.min(p.b, q.b) - Math.max(p.a, q.a) > 1))) continue;
    found.push(t.z); queue.push(t.c);
  }
  return found;
}
const middle = (b: Building): [number, number] => { let x = 0, y = 0; const n = b.r.length / 2; for (let i = 0; i < b.r.length; i += 2) { x += b.r[i] / n; y += b.r[i + 1] / n; } return [x, y]; };
export const buildingsOn = (tiles: Tile[], pieces: Zone[]): Building[] => tiles.flatMap((t) => t.buildings).filter((b) => { const [x, y] = middle(b); return pieces.some((z) => inShape(z, x, y)); });
/** Floors that most of the ground may have today: what a new rule is compared with. Null where the zone fixes none. */
export function ruleOf(block: Building[]): number | null {
  const m = new Map<number, number>(); for (const b of block) if (b.floorsAllowed) m.set(b.floorsAllowed, (m.get(b.floorsAllowed) ?? 0) + b.area);
  return m.size ? [...m].sort((a, b) => b[1] - a[1])[0][0] : null;
}
