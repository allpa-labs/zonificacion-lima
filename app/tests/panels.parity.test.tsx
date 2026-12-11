import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactElement } from 'react';
import { context } from '../src/domain/engine';
import type { LngLat } from '../src/domain/types';
import { BuildingCard } from '../src/features/mapear/BuildingCard';
import { MappingProgress, mappingDate, mappingPercent, NewBuildings, StreetsToMap } from '../src/features/mapear/Mapping';
import { BorderPoint, borderKpis, ConflictList, Dispute, Tripoint, TripointList } from '../src/features/bordes/Borders';
import { firstDiff, fullDataset, golden, raw } from './fixtures';
// @ts-ignore shared with the Node golden generator
import { toText } from './text.mjs';

const T = (el: ReactElement) => toText(renderToStaticMarkup(el));

describe('Colaborar and Límites panels parity', () => {
  const D = fullDataset(), R = raw('rules'), G = golden();
  it('building card for every point', () => {
    const bad: string[] = [];
    G.points.forEach((pt, pi) => {
      const c = context(D, R, pt.p as LngLat), got = T(<BuildingCard c={c} />), want = G.table[pt.bld];
      if (got !== want) bad.push(`pi=${pi} ${firstDiff(got, want)}`);
    });
    expect(bad.length, bad.slice(0, 2).join('\n\n')).toBe(0);
  });
  it('mapping progress, streets and new buildings', () => {
    const got = [mappingPercent(D), T(<MappingProgress D={D} />), mappingDate(D), T(<StreetsToMap D={D} />), T(<NewBuildings D={D} />)].map((x) => toText(x)).join(' ');
    expect(toText(got)).toBe(G.table[G.mapear]);
  });
  it('tripoint cards', () => {
    D.tripoints.forEach((t, i) => expect(T(<Tripoint t={t} />)).toBe(G.table[G.tri[i]]));
  });
  it('border point cards', () => {
    D.boundary.features.slice(0, 50).forEach((f, i) => expect(T(<BorderPoint p={f.properties} R={R} />)).toBe(G.table[G.binfo[i]]));
  });
  it('dispute card', () => expect(T(<Dispute D={D} />)).toBe(G.table[G.disp]));
  it('KPIs and lists', () => {
    expect(borderKpis(D)).toEqual(G.kpis);
    expect(T(<ConflictList D={D} />)).toBe(G.table[G.conf]);
    expect(T(<TripointList D={D} />)).toBe(G.table[G.tris]);
  });
});
