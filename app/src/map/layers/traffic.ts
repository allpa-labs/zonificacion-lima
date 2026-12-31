// Rush-hour traffic. Side streets carry the cars of the homes behind them, as a range. Avenues carry everybody, and nobody
// publishes how many: they are drawn in grey, or in the colour of their speed where it has been measured.
import type { GeoJSONSource } from 'maplibre-gl';
import { TRIPS } from '../../city/flow.ts';
import { carRange, speedOf, stretches, THROUGH, type RoadFile } from '../../city/roads.ts';
import type { Rush } from '../../state/store';
import { T } from '../theme';
import type { MapLayerModule } from '../types';
import { EMPTY, show } from './util';

export const CT = {
  /** cars an hour, middle of the range */
  side: [[10, '#C9D8EA'], [30, '#96B8DF'], [100, '#5A91CF'], [300, '#2563B0'], [1e9, '#143B7D']] as [number, string][],
  get sideDark() { return [[10, '#2C3E54'], [30, '#355F8D'], [100, '#4383C4'], [300, '#74AEE8'], [1e9, '#C2DEFA']] as [number, string][]; },
  get ramp() { return T.dark ? this.sideDark : this.side; },
  get slow() { return T.dark ? '#C4524E' : '#E08A83'; }, get fair() { return T.dark ? '#A87B34' : '#EDC583'; }, get unknown() { return T.dark ? '#4A4E55' : '#C6CACF'; },
};
const SLOW = 20;
const w = (r: Rush) => (r === 'out' ? 0 : 1);

const cache = new WeakMap<RoadFile, { side: any; avenue: any }>();
export function features(F: RoadFile) {
  let c = cache.get(F); if (c) return c;
  const at = (r: RoadFile['roads'][number], a: number, b: number) => { const o: [number, number][] = []; for (let i = a; i <= b; i++) o.push([F.origin[0] + r.p[i * 2] / 10 / F.scale[0], F.origin[1] + r.p[i * 2 + 1] / 10 / F.scale[1]]); return { type: 'LineString', coordinates: o }; };
  const side: any[] = [], avenue: any[] = [];
  for (const r of F.roads) {
    if (THROUGH.has(r.c)) { const v = speedOf(r.n); avenue.push({ type: 'Feature', geometry: at(r, 0, r.p.length / 2 - 1), properties: { /** the label keeps to Latin-1: the map has no other glyphs */ k: !v ? 0 : v.mean[1] <= SLOW ? 1 : 2, l: v ? `${v.mean[0]} a ${v.mean[1]} km/h` : '', big: r.c === 'secondary' ? 0 : 1 } }); }
    else for (const s of stretches(r)) if (s.today[0] + s.today[1] + s.added[0] + s.added[1] > 4) side.push({ type: 'Feature', geometry: at(r, s.a, s.b), properties: { t0: s.today[0], t1: s.today[1], a0: s.added[0], a1: s.added[1] } });
  }
  cache.set(F, (c = { side: { type: 'FeatureCollection', features: side }, avenue: { type: 'FeatureCollection', features: avenue } }));
  return c;
}

let last: RoadFile | null = null;
const wide = (px: number) => ['interpolate', ['exponential', 2], ['zoom'], 12, ['*', ['+', 1, ['get', 'big']], px], 14.5, ['*', ['+', 1.6, ['get', 'big']], px * 1.4], 18, ['*', ['+', 2, ['get', 'big']], px * 9]] as any;

export const trafficLayer: MapLayerModule = {
  id: 'traffic', label: 'Tráfico', group: 'analysis', layerIds: ['tr-line', 'tr-ave', 'tr-speed'],
  add(map) {
    last = null;
    map.addSource('tr', { type: 'geojson', data: EMPTY }); map.addSource('tr-a', { type: 'geojson', data: EMPTY });
    const layout = { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addLayer({ id: 'tr-line', type: 'line', source: 'tr', layout, paint: { 'line-color': CT.ramp[0][1], 'line-width': 2 } });
    map.addLayer({ id: 'tr-ave', type: 'line', source: 'tr-a', layout, paint: { 'line-color': ['match', ['get', 'k'], 1, CT.slow, 2, CT.fair, CT.unknown], 'line-width': wide(1.2) } });
    map.addLayer({ id: 'tr-speed', type: 'symbol', source: 'tr-a', minzoom: 12.5, filter: ['>', ['get', 'k'], 0],
      layout: { visibility: 'none', 'symbol-placement': 'line', 'text-field': ['get', 'l'], 'text-font': ['OpenSansSemibold'], 'text-size': 12, 'symbol-spacing': 260, 'text-padding': 30, 'text-max-angle': 30 },
      paint: { 'text-color': T.ink, 'text-halo-color': T.halo, 'text-halo-width': 2 } });
  },
  update(map, s) {
    const on = s.analysis === 'trafico' && !!s.roads;
    for (const id of this.layerIds) show(map, id, on);
    if (!on) return;
    if (s.roads !== last) { last = s.roads!; const f = features(last); (map.getSource('tr') as GeoJSONSource).setData(f.side); (map.getSource('tr-a') as GeoJSONSource).setData(f.avenue); }
    const k = w(s.rush ?? 'out'), homes: any = s.scenario === 'hoy' ? ['get', `t${k}`] : ['+', ['get', `t${k}`], ['*', (1 + last!.one) / 2, ['get', `a${k}`]]], v = ['*', homes, (TRIPS[0] + TRIPS[1]) / 2], R = CT.ramp;
    map.setPaintProperty('tr-line', 'line-color', ['step', v, R[0][1], ...R.slice(0, -1).flatMap(([top], i) => [top, R[i + 1][1]])]);
    const px = (far: number, near: number) => ['interpolate', ['linear'], ['sqrt', v], 0, far, 25, near];
    map.setPaintProperty('tr-line', 'line-width', ['interpolate', ['exponential', 2], ['zoom'], 12, px(0.5, 3), 15, px(1.4, 7), 18, px(7, 26)]);
  },
};

/** What the nearest street says: a range for a side street, a speed for a measured avenue, or that nobody has published one. */
export interface Near { street?: string; avenue: boolean; speed: ReturnType<typeof speedOf>; today: [number, number]; all: [number, number] }
export function trafficAt(F: RoadFile, p: [number, number], rush: Rush, within = 70): Near | null {
  const x = (p[0] - F.origin[0]) * F.scale[0] * 10, y = (p[1] - F.origin[1]) * F.scale[1] * 10; let best = within * 10, hit: { r: RoadFile['roads'][number]; i: number } | null = null;
  for (const r of F.roads) if (r.c !== 'service') for (let i = 2; i < r.p.length; i += 2) {
    const ax = r.p[i - 2], ay = r.p[i - 1], dx = r.p[i] - ax, dy = r.p[i + 1] - ay, k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - ax - dx * k, y - ay - dy * k);
    if (d < best) { best = d; hit = { r, i: i / 2 - 1 }; }
  }
  if (!hit) return null;
  const s = stretches(hit.r).find((q) => hit!.i >= q.a && hit!.i < q.b), t = s?.today[w(rush)] ?? 0, a = s?.added[w(rush)] ?? 0;
  return { street: hit.r.n, avenue: THROUGH.has(hit.r.c), speed: speedOf(hit.r.n), today: carRange(t), all: carRange(t, a, F.one) };
}
