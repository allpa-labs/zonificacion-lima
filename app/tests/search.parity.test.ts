import { describe, expect, it } from 'vitest';
import { buildStreetIndex, findStreets, NOPE, splitNum, suggestionParts } from '../src/domain/search';
import { fullDataset, golden } from './fixtures';
// @ts-ignore shared with the Node golden generator
import { toText } from './text.mjs';

describe('street search parity', () => {
  const D = fullDataset(), idx = buildStreetIndex(D);
  for (const g of golden().search)
    it(`suggestions for "${g.q}"`, () => {
      const r = findStreets(idx, D, g.q), num = splitNum(g.q).num;
      expect((r || []).map((it) => { const s = suggestionParts(it, num); return toText(`${s.name} ${s.detail}`); })).toEqual(g.items);
      expect(r && !r.length ? NOPE : '').toBe(g.msg);
    });
});
