import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { bldZones, context } from '../src/domain/engine';
import { BuyerResult } from '../src/features/comprar/BuyerResult';
import type { Inputs, LngLat } from '../src/domain/types';
import { fullDataset, golden, raw } from './fixtures';
// @ts-ignore shared with the Node golden generator
import { toText } from './text.mjs';

/** The homes in “Lo que suma” are no longer the old page's: they follow the lot rules of the 3D model, checked in law.test.ts. */
const sums = (t: string) => t.replace(/Lote de \d+ m²[^.]*\. Estimado[\s\S]*?(?=La zonificación fija cuánta)/, '');
/** Since the old page, “Autos” says that it means parked cars, and a range for the rush hour stands below it. */
const asBefore = (t: string) => t.replace('Autos estacionados', 'Autos').replace(/ ?Autos en una hora punta (\d+( a \d+)? \+?)+(?=Agua al día)/, ' ').replace(/ ?<?Autos en una hora punta: entre .*? por departamento\./, '');

describe('Comprar panel parity', () => {
  const D = fullDataset(), R = raw('rules'), G = golden();
  it('renders the same text as the old renderBuyer for every case', () => {
    const ctxs = new Map<number, any>(), bad: string[] = [];
    for (const c of G.cases) {
      let cur = ctxs.get(c.pi);
      if (!cur) { cur = context(D, R, G.points[c.pi].p as LngLat); cur.via = 'tap'; cur.zones = bldZones(D, R, cur); ctxs.set(c.pi, cur); }
      const got = asBefore(toText(renderToStaticMarkup(<BuyerResult D={D} R={R} cur={cur} inp={c.inp as Inputs} F={c.F} example={false} />)));
      const want = G.table[c.buyer];
      if (sums(got) !== sums(want) && bad.length < 2) {
        let i = 0; while (sums(got)[i] === sums(want)[i]) i++;
        bad.push(`pi=${c.pi} ${JSON.stringify(c.inp)} F=${c.F} at ${i}\nWANT …${want.slice(Math.max(0, i - 80), i + 120)}\nGOT  …${got.slice(Math.max(0, i - 80), i + 120)}`);
      } else if (sums(got) !== sums(want)) bad.push('');
    }
    expect(bad.length, bad.slice(0, 2).join('\n\n')).toBe(0);
  });
});
