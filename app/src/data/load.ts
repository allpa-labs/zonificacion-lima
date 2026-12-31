// Fetches data.json (with a progress message, it is ~2 MB) and rules.json, and indexes the data.
import { indexDataset, indexFC } from '../domain/dataset';
import type { RoadFile } from '../city/roads.ts';
import type { Addresses, Dataset, FC, OsmProps, PolyGeometry, Rules } from '../domain/types';

export async function getJSON<T = any>(url: string, label: string, onProgress: (msg: string) => void): Promise<T> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  const len = +(r.headers.get('content-length') || 0);
  if (!r.body) return r.json();
  const rd = r.body.getReader(), chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    chunks.push(value); got += value.length;
    onProgress(`Cargando ${label}… ${(got / 1048576).toFixed(1)} MB${len ? ' de ' + (len / 1048576).toFixed(1) : ''}`);
  }
  return JSON.parse(await new Blob(chunks as BlobPart[]).text());
}

export async function loadDataset(base: string, onProgress: (msg: string) => void): Promise<{ D: Dataset; R: Rules }> {
  const [raw, R] = await Promise.all([
    getJSON(base + 'data.json', 'mapa', onProgress),
    fetch(base + 'rules.json').then((r) => { if (!r.ok) throw new Error(base + 'rules.json ' + r.status); return r.json(); }),
  ]);
  return { D: indexDataset(raw), R };
}

/** Buildings without floors, loaded after the map is up. */
export const loadTodo = (base: string) => getJSON<FC<OsmProps, PolyGeometry>>(base + 'osm_todo.json', 'edificios', () => {}).then(indexFC);
export const loadAddresses = (base: string) => fetch(base + 'addresses.json').then((r) => (r.ok ? (r.json() as Promise<Addresses>) : null));
/** Estimated heights from satellite images for the buildings without floors (scripts/enrich_city_tiles.py). */
export const loadEst = (base: string) => fetch(base + 'heights_est.json').then((r) => (r.ok ? (r.json() as Promise<Record<string, number>>) : null));
/** Streets with the homes that leave through each (scripts/build_roads.py, app/scripts/city-facts.ts). */
export const loadRoads = (base: string) => fetch(base + 'roads.json').then((r) => (r.ok ? (r.json() as Promise<RoadFile>) : null));
