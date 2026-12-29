// The buildings without floors (osm_todo.json, about 2 MB) and their estimated heights are not needed to draw the
// map or answer the first question, so they wait until the page is idle. Anything that needs them sooner asks here.
import { useApp } from '../state/store';
import { loadEst, loadTodo } from './load';

let todo: Promise<void> | null = null, est: Promise<void> | null = null;
/** Fetch the buildings without floors, once, and then their estimated heights (the model is rebuilt once with both).
 *  Resolves when the buildings are in the store; a failure is logged and the next call tries again. */
export function needTodo(base = 'data/'): Promise<void> {
  return (todo ??= loadTodo(base).then((t) => {
    useApp.getState().setTodo(t);
    est ??= loadEst(base).then((e) => { if (e) useApp.getState().setEst(e); }).catch((e) => { est = null; console.error(e); });
  }).catch((e) => { todo = null; console.error(e); }));
}

/** Run `f` when the browser has nothing else to do, or after `wait` ms at the latest. Safari has no requestIdleCallback. */
export function whenIdle(f: () => void, wait = 3000) {
  if (typeof requestIdleCallback === 'function') requestIdleCallback(() => f(), { timeout: wait });
  else setTimeout(f, 300);
}
