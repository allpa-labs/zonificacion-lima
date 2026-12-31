// Rush-hour traffic. Side streets carry the cars of the homes behind them, as a range. Avenues carry everybody, and nobody
// publishes how many: they are drawn in grey, or in the colour of their speed where it has been measured.
import maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MLMap } from 'maplibre-gl';
import { Cars, Kind, SIZE, type CarStreet } from '../../city/cars.ts';
import { TRIPS } from '../../city/flow.ts';
import { carRange, metresOf, middle, speedOf, stretches, THROUGH, type RoadFile } from '../../city/roads.ts';
import type { Rush } from '../../state/store';
import { T } from '../theme';
import type { MapLayerModule, MapViewState } from '../types';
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

/** The streets as the cars read them. */
export function carStreets(F: RoadFile, rush: Rush, all: boolean): CarStreet[] {
  return F.roads.map((r) => {
    const load: number[] = [], extra: number[] = [];
    if (!THROUGH.has(r.c)) for (const s of stretches(r)) for (let i = s.a; i < s.b; i++) { load.push(s.today[w(rush)]); extra.push(all ? (s.added[w(rush)] * (1 + F.one)) / 2 : 0); }
    return { c: r.c, n: r.n, o: r.o, p: metresOf(r), load, extra };
  });
}

const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Seen from far, a car at its true speed hardly moves: the film runs up to six times faster there, and at its own pace up close. */
export const pace = (zoom: number) => Math.max(1, Math.min(6, 2 ** (16.8 - zoom)));
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const paint = () => { const o: number[][] = []; const ink = T.dark ? '#D8DADF' : '#3A3F45'; for (const [k, c] of [[Kind.car, ink], [Kind.taxi, '#E3A900'], [Kind.combi, T.dark ? '#58B8A8' : '#1F7A6C'], [Kind.bus, T.dark ? '#58B8A8' : '#1F7A6C'], [Kind.truck, '#8B7355'], [Kind.home, T.dark ? '#8CC4FF' : '#0B4FA8'], [Kind.added, T.allowed]] as [number, string][]) o[k] = rgb(c); return o; };

/** Every car as a small rectangle in true metres, never thinner than a pixel and a half. */
class CarLayer {
  id = 'tr-cars'; type = 'custom' as const; renderingMode = '2d' as const;
  private map!: MLMap; private gl!: WebGLRenderingContext; private prog!: WebGLProgram; private buf!: WebGLBuffer;
  private at: Record<string, number> = {}; private u: Record<string, WebGLUniformLocation | null> = {};
  private cars: Cars | null = null; private key = ''; private warm = 0; private last = 0; private timer = 0; private out = new Float32Array(0); private hue = paint(); private n = 0;
  private origin = { x: 0, y: 0, k: 1 };
  on = false; moving = true;

  set(s: MapViewState) {
    this.on = s.analysis === 'trafico' && !!s.roads; this.moving = s.moving !== false && !still();
    if (!this.on) { this.cars = null; this.key = ''; return; }
    const F = s.roads!, rush = s.rush ?? 'out', all = s.scenario !== 'hoy', key = `${rush}${all}`;
    if (key !== this.key) {
      this.key = key; this.cars = new Cars(carStreets(F, rush, all), rush, { warm: 0 }); this.warm = 0; this.last = 0;
      const o = maplibregl.MercatorCoordinate.fromLngLat(F.origin); this.origin = { x: o.x, y: o.y, k: o.meterInMercatorCoordinateUnits() };
    }
  }
  onAdd(map: MLMap, gl: WebGLRenderingContext) {
    this.map = map; this.gl = gl;
    const sh = (t: number, src: string) => { const q = gl.createShader(t)!; gl.shaderSource(q, src); gl.compileShader(q); return q; };
    this.prog = gl.createProgram()!;
    gl.attachShader(this.prog, sh(gl.VERTEX_SHADER, 'attribute vec2 p; attribute vec3 c; uniform mat4 m; varying vec3 v; void main(){ v=c; gl_Position=m*vec4(p,0.,1.); }'));
    gl.attachShader(this.prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec3 v; uniform float a; void main(){ gl_FragColor=vec4(v*a,a); }'));
    gl.linkProgram(this.prog); this.buf = gl.createBuffer()!;
    for (const k of ['p', 'c']) this.at[k] = gl.getAttribLocation(this.prog, k);
    for (const k of ['m', 'a']) this.u[k] = gl.getUniformLocation(this.prog, k);
  }
  onRemove() { clearTimeout(this.timer); }
  prerender() {
    const C = this.cars; if (!this.on || !C) return;
    const now = performance.now(), z = this.map.getZoom();
    // the first moments are played fast and unseen, a few steps per frame, so that opening the layer does not stall the page
    if (this.warm < 1) { for (let i = 0; i < 10; i++) C.step(0.5); this.warm = Math.min(1, this.warm + 1 / 14); }
    else if (this.moving && now - this.last > 30) C.step(Math.min(0.1, (now - (this.last || now)) / 1000) * pace(z));
    else if (this.moving) return;
    this.last = now; this.fill(z);
  }
  private fill(zoom: number) {
    const C = this.cars!, px = 40075016.7 * Math.cos((12.09 * Math.PI) / 180) / (512 * 2 ** zoom), long = 3 * px, thin = 1.6 * px, some = Math.max(0.12, Math.min(1, 2 ** (zoom - 15.8)));
    const b = this.map.getBounds(), O = this.origin, edge = (l: { lng: number; lat: number }) => { const q = maplibregl.MercatorCoordinate.fromLngLat(l); return [(q.x - O.x) / O.k, (O.y - q.y) / O.k]; }, [x0, y0] = edge(b.getSouthWest()), [x1, y1] = edge(b.getNorthEast());
    if (this.out.length < C.count * 30) this.out = new Float32Array(Math.ceil(C.count * 1.2) * 30);
    const o = this.out; let k = 0;
    for (let i = 0; i < C.count; i++) {
      const x = C.data[i * 4], y = C.data[i * 4 + 1], h = C.data[i * 4 + 2], kind = C.data[i * 4 + 3];
      if (x < x0 || x > x1 || y < y0 || y > y1 || (kind < Kind.home && (i * 0.618034) % 1 > some)) continue;   // from far, a sample of the avenues; homes are always all there
      const mine = kind >= Kind.home ? 1.35 : 1, l = Math.max(SIZE[kind][0], long * mine) / 2, t = Math.max(SIZE[kind][1], thin * mine) / 2, cx = Math.cos(h) * l, cy = Math.sin(h) * l, sx = -Math.sin(h) * t, sy = Math.cos(h) * t, [r, g, bl] = this.hue[kind];
      const put = (a: number, q: number) => { o[k++] = x + cx * a + sx * q; o[k++] = y + cy * a + sy * q; o[k++] = r; o[k++] = g; o[k++] = bl; };
      put(-1, -1); put(1, -1); put(1, 1); put(-1, -1); put(1, 1); put(-1, 1);
    }
    this.n = k / 5;
  }
  render(gl: WebGLRenderingContext, matrix: ArrayLike<number>) {
    if (!this.on || !this.cars) return;
    if (this.n && this.warm > 0.5) {
      // metres from the origin, moved into the map's own square in double precision
      const { x, y, k } = this.origin, m = Array.from(matrix), M = new Float32Array(16);
      for (let r = 0; r < 4; r++) { M[r] = m[r] * k; M[4 + r] = -m[4 + r] * k; M[8 + r] = m[8 + r]; M[12 + r] = m[r] * x + m[4 + r] * y + m[12 + r]; }
      gl.useProgram(this.prog); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.out.subarray(0, this.n * 5), gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(this.at.p); gl.vertexAttribPointer(this.at.p, 2, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(this.at.c); gl.vertexAttribPointer(this.at.c, 3, gl.FLOAT, false, 20, 8);
      gl.uniformMatrix4fv(this.u.m, false, M); gl.uniform1f(this.u.a, (this.warm - 0.5) * 2 * 0.95);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.drawArrays(gl.TRIANGLES, 0, this.n);
    }
    if (this.warm < 1) this.map.triggerRepaint();
    else if (this.moving) { clearTimeout(this.timer); this.timer = window.setTimeout(() => this.map.triggerRepaint(), 30); }
  }
}
let cars: CarLayer | null = null, last: RoadFile | null = null;
const wide = (px: number) => ['interpolate', ['exponential', 2], ['zoom'], 12, ['*', ['+', 1, ['get', 'big']], px], 14.5, ['*', ['+', 1.6, ['get', 'big']], px * 1.4], 18, ['*', ['+', 2, ['get', 'big']], px * 9]] as any;

export const trafficLayer: MapLayerModule = {
  id: 'traffic', label: 'Tráfico', group: 'analysis', layerIds: ['tr-line', 'tr-ave', 'tr-cars', 'tr-speed'],
  add(map) {
    last = null; cars = new CarLayer();
    map.addSource('tr', { type: 'geojson', data: EMPTY }); map.addSource('tr-a', { type: 'geojson', data: EMPTY });
    const layout = { visibility: 'none', 'line-cap': 'round', 'line-join': 'round' } as const;
    map.addLayer({ id: 'tr-line', type: 'line', source: 'tr', layout, paint: { 'line-color': CT.ramp[0][1], 'line-width': 2 } });
    map.addLayer({ id: 'tr-ave', type: 'line', source: 'tr-a', layout, paint: { 'line-color': ['match', ['get', 'k'], 1, CT.slow, 2, CT.fair, CT.unknown], 'line-width': wide(1.2) } });
    map.addLayer(cars as any);
    map.addLayer({ id: 'tr-speed', type: 'symbol', source: 'tr-a', minzoom: 12.5, filter: ['>', ['get', 'k'], 0],
      layout: { visibility: 'none', 'symbol-placement': 'line', 'text-field': ['get', 'l'], 'text-font': ['OpenSansSemibold'], 'text-size': 12, 'symbol-spacing': 260, 'text-padding': 30, 'text-max-angle': 30 },
      paint: { 'text-color': T.ink, 'text-halo-color': T.halo, 'text-halo-width': 2 } });
  },
  update(map, s) {
    const on = s.analysis === 'trafico' && !!s.roads;
    for (const id of this.layerIds) show(map, id, on);
    cars?.set(s); if (!on) return;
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
export { middle };
