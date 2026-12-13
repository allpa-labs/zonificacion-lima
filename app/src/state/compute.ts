// The main thread's handle on the analysis worker: build the model, then ask for shadows and sun hours. Requests of
// one kind are coalesced, latest wins (the sun slider fires many while dragging).
import type { Model } from '../domain/analysis';
import { Bins, type HeightEstimates } from '../domain/buildings';
import type { Day } from '../domain/daylight';
import type { Dataset, LngLat, Rules } from '../domain/types';
import { run, type ModelData, type Req, type ShadowFCs } from '../workers/tasks';

let worker: Worker | null | undefined;
function getWorker(): Worker | null {
  if (worker !== undefined) return worker;
  try { worker = typeof Worker !== 'undefined' ? new Worker(new URL('../workers/analysis.worker.ts', import.meta.url), { type: 'module' }) : null; }
  catch { worker = null; }
  if (worker) worker.onmessage = (e) => { const cb = waiting.get(e.data.id); waiting.delete(e.data.id); cb?.(e.data); };
  return worker;
}
let seq = 0;
const waiting = new Map<number, (m: { r: any; err: string | null }) => void>();

function call<T>(q: Req): Promise<T> {
  const w = getWorker();
  if (!w) { try { return Promise.resolve(run(q) as T); } catch (e) { return Promise.reject(e); } }
  return new Promise((ok, no) => { const id = ++seq; waiting.set(id, (m) => (m.err ? no(new Error(m.err)) : ok(m.r))); w.postMessage({ id, q }); });
}

/** Latest-wins queue per kind: while one request runs, only the newest waiting one is sent next. */
function latest<A extends any[], T>(f: (...a: A) => Promise<T>) {
  let busy = false, next: { a: A; ok: (v: T | null) => void } | null = null;
  const go = (a: A, ok: (v: T | null) => void) => {
    busy = true;
    f(...a).then(ok, (e) => { console.error(e); ok(null); }).finally(() => { busy = false; if (next) { const n = next; next = null; go(n.a, n.ok); } });
  };
  return (...a: A) => new Promise<T | null>((ok) => {
    if (!busy) return go(a, ok);
    next?.ok(null); // superseded
    next = { a, ok };
  });
}

let buildSeq = 0;
/** Builds the model in the worker; resolves null if a newer build started meanwhile. */
export async function buildModelAsync(D: Dataset, R: Rules, est: HeightEstimates | null): Promise<Model | null> {
  const my = ++buildSeq;
  const m = await call<ModelData>({ k: 'build', D: { zoning: D.zoning, plan: D.plan, osm: D.osm, todo: D.todo, streets: D.streets, roads: D.roads }, R, est });
  if (my !== buildSeq || !m) return null;
  return { ...m, bins: new Bins(m.B) };
}
export const shadowsAsync = latest((day: Day, hour: number, max: boolean) => call<ShadowFCs | null>({ k: 'shadows', day, hour, max }));
export const sunAsync = latest((p: LngLat, day: Day) => call<{ hoy: number; max: number } | null>({ k: 'sun', p, day }));
