import { describe, expect, it } from 'vitest';
import { at, bldAt, indexDataset } from '../src/domain/dataset';
import { golden, raw } from './fixtures';

describe('dataset', () => {
  const D = indexDataset(raw('data'));
  it('finds the example zone like the old engine', () => {
    const g = golden(), eng = JSON.parse(g.table[g.cases[0].engine]);
    expect(at(D.zoning, g.points[0].p)?.properties.z).toBe(eng.ctx.z);
  });
  it('bldAt works without todo', () => {
    const p = golden().points.find((x) => JSON.parse(golden().table[golden().cases.find((c) => golden().points[c.pi] === x)!.engine]).ctx.bld?.lv)!.p;
    expect(D.todo).toBeUndefined();
    expect(bldAt(D, p)?.lv).toBeGreaterThan(0);
    expect(() => bldAt(D, [-77.2, -12.3])).not.toThrow();
  });
});
