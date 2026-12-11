import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { bldZones, context } from '../src/domain/engine';
import { NeighResult } from '../src/features/vecinos/NeighResult';
import type { LngLat } from '../src/domain/types';
import { fullDataset, golden, raw } from './fixtures';
// @ts-ignore shared with the Node golden generator
import { toText } from './text.mjs';

export function firstDiff(got: string, want: string) {
  let i = 0; while (got[i] === want[i]) i++;
  return `at ${i}\nWANT …${want.slice(Math.max(0, i - 80), i + 120)}\nGOT  …${got.slice(Math.max(0, i - 80), i + 120)}`;
}

describe('Mi barrio panel parity', () => {
  const D = fullDataset(), R = raw('rules'), G = golden();
  it('renders the same text as the old renderNeigh for every point', () => {
    const bad: string[] = [];
    G.points.forEach((pt, pi) => {
      const cur: any = context(D, R, pt.p as LngLat); cur.via = 'tap'; cur.zones = bldZones(D, R, cur);
      const got = toText(renderToStaticMarkup(<NeighResult D={D} R={R} cur={cur} />)), want = G.table[pt.neigh];
      if (got !== want) bad.push(`pi=${pi} ${firstDiff(got, want)}`);
    });
    expect(bad.length, bad.slice(0, 2).join('\n\n')).toBe(0);
  });
});
