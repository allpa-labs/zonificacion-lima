// Runs the analysis tasks off the main thread, so the map and the sun slider stay responsive.
import { run, type Req } from './tasks';

self.onmessage = (e: MessageEvent<{ id: number; q: Req }>) => {
  let r: unknown = null, err: string | null = null;
  try { r = run(e.data.q); } catch (x) { err = String(x); }
  (self as unknown as Worker).postMessage({ id: e.data.id, r, err });
};
