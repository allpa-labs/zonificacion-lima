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
    expect(added.map(([id]) => id)).toEqual(['z-fill', 'h-fill', 'p-fill', 'z-line', 'osm-l', 'todo-l', 'nw-pt', 'st-hl', 'ch-line', 'd-line', 'ring-l', 'b-pt', 'disp-l', 'tri-ring-l', 'tri-pt', 'st-lab']);
    expect(added.find(([id]) => id === 'disp-l')![1]).toBe('d-line');
    expect(layers.length).toBeGreaterThan(0);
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
        expect(state.get('z-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : 0.88);
        expect(state.get('p-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : 0.95);
        expect(state.get('h-fill:fill-opacity')).toEqual(view === 'mapear' ? 0.22 : EST);
        expect(state.get('osm-l:line-opacity')).toBe(view === 'mapear' ? 0.9 : 0.55);
      });
});
