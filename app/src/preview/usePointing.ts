// Pointing with intent. Crossing the page to reach something else lights nothing: a first pause does. From then on the
// answer follows the hand at once, and it stays a moment after leaving, so a small gap between two rows does not blink.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Building } from '../city/types.ts';

/** What is pointed at, as the id of the row that shows it. A building is itself. */
export type Point = { row: string } | { b: Building };
export const samePoint = (a: Point | null, b: Point | null) => a === b || (!!a && !!b && ('row' in a ? 'row' in b && a.row === b.row : 'b' in b && a.b === b.b));
/** Milliseconds: the first pause, and how long it stays. */
export const REST = 90, STAY = 140;

/** A value that waits for intent. `say(null)` when the hand leaves, `drop` to forget at once. */
export function useIntent<T>(same: (a: T | null, b: T | null) => boolean) {
  const [value, set] = useState<T | null>(null), live = useRef<T | null>(null), next = useRef<T | null>(null), timer = useRef(0), eq = useRef(same); eq.current = same;
  const settle = useCallback((v: T | null) => { clearTimeout(timer.current); live.current = next.current = v; set((was) => (eq.current(was, v) ? was : v)); }, []);
  const say = useCallback((v: T | null) => {
    if (eq.current(v, next.current)) return;   // already there, or already waiting for it
    next.current = v; clearTimeout(timer.current);
    if (v !== null && live.current !== null) settle(v); else timer.current = window.setTimeout(() => settle(v), v === null ? STAY : REST);
  }, [settle]);
  const drop = useCallback(() => settle(null), [settle]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return { value, say, drop };
}

/** What the mouse is over in the model: the row it belongs to, the building itself, and what to write beside the cursor. */
export interface Under { point: Point | null; b: Building | null; title: string; hint: string }
const sameUnder = (a: Under | null, b: Under | null) => a === b || (!!a && !!b && a.b === b.b && a.title === b.title && a.hint === b.hint && samePoint(a.point, b.point));

/** Everything pointed at: from the panel, from the model, and kept lit with a click until it is clicked again. */
export function usePointing() {
  const over = useIntent<Point>(samePoint), under = useIntent<Under>(sameUnder), [kept, setKept] = useState<Point | null>(null);
  /** After a click the list may move under a still mouse. Rows stay quiet until the hand moves again, so what was clicked is what is lit. */
  const quiet = useRef(false);
  const point = useCallback((p: Point | null) => { if (!quiet.current || p === null) over.say(p); }, [over.say]);
  const keep = useCallback((p: Point) => { quiet.current = true; over.drop(); setKept((was) => (samePoint(was, p) ? null : p)); }, [over.drop]);
  useEffect(() => { const wake = (e: PointerEvent) => { if (e.movementX || e.movementY) quiet.current = false; }; addEventListener('pointermove', wake, true); return () => removeEventListener('pointermove', wake, true); }, []);
  const clear = useCallback(() => { over.drop(); under.drop(); setKept(null); }, [over.drop, under.drop]);
  return { over: over.value, under: under.value, kept, point, sweep: under.say, keep, clear };
}
