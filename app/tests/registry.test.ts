import { describe, expect, it } from 'vitest';
import { addAll, layers, updateAll } from '../src/map/registry';
import { fullDataset } from './fixtures';
import type { View } from '../src/state/url';

/** Records what the layer modules do to the map. */
function fakeMap() {
  const added: [string, string | undefined][] = [], sources = new Set<string>(), state = new Map<string, any>(), data = new Map<string, any>();
  const m = {
    addSource: (id: string, src: any) => { if (sources.has(id)) throw new Error('dup source ' + id); sources.add(id); data.set(id, src.data); },
    getSource: (id: string) => (sources.has(id) ? { setData() {} } : undefined),
    addLayer: (l: any, before?: string) => { added.push([l.id, before]); state.set(l.id + ':visibility', l.layout?.visibility ?? 'visible'); },
    getLayer: (id: string) => (added.some(([x]) => x === id) ? {} : undefined),
    setLayoutProperty: (id: string, k: string, v: any) => state.set(`${id}:${k}`, v),
    setPaintProperty: (id: string, k: string, v: any) => state.set(`${id}:${k}`, v),
    setFilter() {},
  };
  return { m: m as any, added, state, data };
}
const EST = ['case', ['==', ['get', 'tf'], 'estimate'], 0.45, 0.9];

describe('layer registry', () => {
  it('the no-floors outlines start filled when the list loaded before the map', () => {
    const { m, data } = fakeMap();
    const D = fullDataset();
    addAll(m, D, { view: 'mapear', mode: 'h' });
    expect(data.get('todo')).toBe(D.todo);
  });
  it('adds layers in the old order', () => {
    const { m, added } = fakeMap();
    addAll(m, fullDataset(), { view: 'comprar', mode: 'h' });
    expect(added.map(([id]) => id)).toEqual(['z-fill', 'h-fill', 'p-fill', 'crowd-fill', 'z-line', 'osm-l', 'todo-l', 'sh-max', 'sh-hoy', 'tr-line', 'tr-ave', 'tr-cars', 'tr-speed', 'nw-pt', 'st-hl', 'ch-line', 'd-line', 'ring-l',
      'hov-line', 'sel-fill', 'sel-line', 'b3-osm', 'b3-est', 'b3-ghost', 'b-pt', 'disp-l', 'tri-ring-l', 'tri-pt', 'st-lab']);
    expect(added.find(([id]) => id === 'disp-l')![1]).toBe('d-line');
    expect(layers.length).toBeGreaterThan(0);
  });
  it('shows one analysis at a time, and the 3D buildings with their ghost', async () => {
    const { buildModel } = await import('../src/domain/analysis');
    const { raw } = await import('./fixtures');
    const D = fullDataset(), model = buildModel(D, raw('rules'), null);
    const { m, state } = fakeMap();
    addAll(m, D, { view: 'comprar', mode: 'h' });
    const vis = (id: string) => state.get(id + ':visibility');
    updateAll(m, { view: 'comprar', mode: 'h', model, analysis: 'densidad', scenario: 'inc', threeD: true });
    expect(vis('crowd-fill')).toBe('visible'); expect(vis('sh-hoy')).toBe('none'); expect(vis('tr-line')).toBe('none');
    expect(vis('b3-osm')).toBe('visible'); expect(vis('b3-ghost')).toBe('visible');
    expect(state.get('h-fill:fill-opacity')).toBe(0.18);
    updateAll(m, { view: 'comprar', mode: 'h', model, analysis: 'sol', scenario: 'hoy', day: 'jun', hour: 9, threeD: false });
    expect(vis('crowd-fill')).toBe('none'); expect(vis('sh-hoy')).toBe('visible'); expect(vis('sh-max')).toBe('none'); expect(vis('b3-osm')).toBe('none');
    updateAll(m, { view: 'comprar', mode: 'h', model, analysis: 'trafico', scenario: 'max' });
    expect(vis('tr-line')).toBe('none');   // the streets have not arrived
    const roads = { origin: [-77.05, -12.09], scale: [108850, 110600], one: 0.5, homes: [100, 100], roads: [{ c: 'residential', p: [0, 0, 1000, 0], h: [0, 100, 100, 50, 50] }, { c: 'primary', n: 'Avenida Javier Prado Oeste', o: 1, p: [1000, 0, 3000, 0] }] } as any;
    updateAll(m, { view: 'comprar', mode: 'h', model, analysis: 'trafico', scenario: 'max', roads });
    expect(vis('tr-line')).toBe('visible'); expect(vis('tr-ave')).toBe('visible'); expect(vis('sh-hoy')).toBe('none');
  });
  for (const view of ['comprar', 'vecinos', 'bordes', 'mapear'] as View[])
    for (const mode of ['z', 'h'] as const)
      it(`visibility and opacity for ${view} / ${mode}`, () => {
        const { m, state } = fakeMap();
        addAll(m, fullDataset(), { view: 'comprar', mode: 'h' });
        updateAll(m, { view, mode });
        const vis = (id: string) => state.get(id + ':visibility');
        const on = (b: boolean) => (b ? 'visible' : 'none');
        expect(vis('z-fill')).toBe(on(mode === 'z'));
        expect(vis('h-fill')).toBe(on(mode === 'h'));
        expect(vis('p-fill')).toBe(on(mode === 'h'));
        for (const id of ['b-pt', 'tri-pt', 'tri-ring-l', 'disp-l']) expect(vis(id)).toBe(on(view === 'bordes'));
        expect(vis('ring-l')).toBe(on(view === 'vecinos'));
        expect(vis('nw-pt')).toBe(on(view === 'mapear'));
        expect(vis('todo-l')).toBe(on(view === 'mapear'));
        expect(state.get('z-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : 0.8);
        expect(state.get('p-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : 0.95);
        expect(state.get('h-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : EST);
        expect(state.get('osm-l:line-opacity')).toBe(view === 'mapear' ? 0.9 : 0.55);
      });
});
