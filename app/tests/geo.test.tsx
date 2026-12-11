// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/map/MapView', () => ({ MapView: ({ children }: any) => <div id="map">{children}</div> }));
vi.mock('../src/data/load', () => ({ loadDataset: () => new Promise(() => {}), loadTodo: () => new Promise(() => {}), loadAddresses: () => new Promise(() => {}) }));

describe('Usar mi ubicación', () => {
  it('does nothing until the data has loaded, like the old page', async () => {
    (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
    const { App } = await import('../src/App');
    const { mapRef } = await import('../src/map/mapRef');
    const trigger = vi.fn();
    mapRef.geo = { trigger } as any;
    const el = document.createElement('div'); document.body.append(el);
    await act(async () => createRoot(el).render(<App />));
    await act(async () => (document.getElementById('geo-btn') as HTMLButtonElement).click());
    expect(trigger).not.toHaveBeenCalled();
    expect(document.getElementById('geo-help')!.textContent).toBe('Si estás en tu edificio, el mapa te lleva directo a él.');
  });
});
