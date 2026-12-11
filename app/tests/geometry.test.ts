import { describe, expect, it } from 'vitest';
import { dist, inPoly } from '../src/domain/geometry';
import type { PolyGeometry } from '../src/domain/types';

describe('geometry', () => {
  it('inPoly respects holes', () => {
    const g: PolyGeometry = { type: 'Polygon', coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]], [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]]] };
    expect(inPoly([1, 1], g)).toBe(true);
    expect(inPoly([5, 5], g)).toBe(false);
    expect(inPoly([11, 5], g)).toBe(false);
  });
  it('dist is in metres at Lima latitude', () => {
    expect(dist([-77.05, -12.09], [-77.049, -12.09])).toBeCloseTo(108.88, 0);
  });
});
