import { describe, expect, it } from 'vitest';
import { indexDataset, indexFC } from '../src/domain/dataset';
import { assess, bldZones, context, visRoute, zoneLead } from '../src/domain/engine';
import type { Dataset, Inputs, LngLat } from '../src/domain/types';
import { golden, raw } from './fixtures';
// @ts-ignore shared with the Node golden generator
import { serializeEngine } from './serialize.mjs';

export function fullDataset(): Dataset {
  const D = indexDataset(raw('data'));
  D.todo = indexFC(raw('osm_todo'));
  D.addr = raw('addresses');
  return D;
}

describe('engine parity with the old page', () => {
  const D = fullDataset(), R = raw('rules'), G = golden();
  it('reproduces every golden case', () => {
    const ctxs = new Map<number, any>();
    const bad: string[] = [];
    for (const c of G.cases) {
      let cur = ctxs.get(c.pi);
      if (!cur) { cur = context(D, R, G.points[c.pi].p as LngLat); cur.zones = bldZones(D, R, cur); ctxs.set(c.pi, cur); }
      const inp = c.inp as Inputs, lead = zoneLead(D, R, cur, inp), a = assess(D, R, lead.c, inp, c.F);
      const got = JSON.parse(JSON.stringify(serializeEngine(cur, cur.zones, lead, a, visRoute(D, R, lead.c, inp))));
      const want = JSON.parse(G.table[c.engine]);
      if (JSON.stringify(got) !== JSON.stringify(want)) {
        try { expect(got).toEqual(want); } catch (e: any) { bad.push(`case pi=${c.pi} ${JSON.stringify(c.inp)} F=${c.F}\n${String(e.message).slice(0, 1500)}`); }
      }
    }
    expect(bad.length, bad.slice(0, 2).join('\n\n')).toBe(0);
  });
  it('a point with no zone has nothing to compare', () => {
    const cur: any = context(D, R, [-77.2, -12.3]); cur.zones = bldZones(D, R, cur);
    const a = assess(D, R, cur, { lot: null, park: false, w: null, res: true, vis: false }, null);
    expect(a.v.t).toBe('Sin altura que comparar');
  });
});
