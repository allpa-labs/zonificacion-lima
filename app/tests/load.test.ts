import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadDataset } from '../src/data/load';

describe('loadDataset', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('rejects when data.json is missing', async () => {
    vi.stubGlobal('fetch', async (u: string) => new Response('nope', { status: 404, statusText: u }));
    await expect(loadDataset('./', () => {})).rejects.toThrow(/data\.json 404/);
  });
  it('indexes the data and reports progress', async () => {
    const data = { zoning: { type: 'FeatureCollection', features: [] } } as any;
    for (const k of ['plan', 'roads', 'streets', 'changes', 'districts', 'soil', 'osm']) data[k] = { type: 'FeatureCollection', features: [] };
    data.zoning.features.push({ type: 'Feature', properties: { z: 'RDM' }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } });
    vi.stubGlobal('fetch', async (u: string) => new Response(JSON.stringify(u.endsWith('rules.json') ? { ok: 1 } : data)));
    const msgs: string[] = [];
    const { D, R } = await loadDataset('./', (m) => msgs.push(m));
    expect(D.zoning.features[0]._b).toEqual([0, 0, 1, 1]);
    expect(R).toEqual({ ok: 1 });
    expect(msgs.at(-1)).toMatch(/^Cargando mapa… \d+\.\d MB/);
  });
});
