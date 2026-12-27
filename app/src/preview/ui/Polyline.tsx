// A line drawn by hand on the ground, corner by corner, and the same line afterwards with its corners to drag.
// It works on any surface that can turn screen points into metres and back, and it does not know what the outline is for.
import { useCallback, useEffect, useReducer, useRef, useState, type RefObject } from 'react';
import { crosses, faultOf, lengthOf, pairs, ringOf, signedArea, snap, type Fault, type Pt } from '../../city/draw.ts';
import { UndoIcon } from './icons.tsx';

export interface Stage {
  /** what is drawn on: it keeps its own drag and zoom, the line only takes taps */
  surface: RefObject<HTMLElement | null>;
  /** 0..1 from the top left to metres, and back */
  ground: (u: number, v: number) => Pt | null;
  screen: (x: number, y: number) => [number, number];
  /** calls back whenever the view has moved; returns how to stop */
  follow: (fn: () => void) => () => void;
}
export interface Limits { /** m² */ min: number; max: number }
const NEAR = 14;   // px: a tap this close to a corner means that corner
const metres = (v: number) => `${v.toLocaleString('es-PE', { maximumFractionDigits: 1 })} m`, square = (v: number) => `${Math.round(v).toLocaleString('es-PE')} m²`;
const FAULT: Record<Fault, string> = { crossed: 'Las líneas se cruzan', small: 'Es muy pequeño', large: 'Es muy grande' };

function useStage({ surface, ground, screen, follow }: Stage) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => follow(redraw), [follow]);
  const put = (p: Pt): Pt => { const el = surface.current, [u, v] = screen(...p); return el ? [u * el.clientWidth, v * el.clientHeight] : [0, 0]; };
  const at = (e: { clientX: number; clientY: number }): Pt | null => { const r = surface.current!.getBoundingClientRect(); return ground((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); };
  const local = (e: { clientX: number; clientY: number }): Pt => { const r = surface.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  return { put, at, local };
}
const path = (p: Pt[]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
/** The length of a side, written beside it once there is room. */
function Side({ a, b, m }: { a: Pt; b: Pt; m: number }) {
  const l = lengthOf(a, b); if (l < 44) return null;
  let t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (Math.abs(t) > Math.PI / 2) t += Math.PI;
  return <text transform={`translate(${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}) rotate(${((t * 180) / Math.PI).toFixed(1)})`} y="-7">{metres(m)}</text>;
}

/** Tap to add corners. Closes on the first corner, on a second tap on the last one, with Enter or with the button. */
export function DrawLine({ stage, limits, grain, onDone, onCancel }: { stage: Stage; limits: Limits; /** direction the first side leans to, in degrees */ grain?: (x: number, y: number) => number | undefined; onDone: (ring: number[]) => void; onCancel: () => void }) {
  const { put, at, local } = useStage(stage), [p, setP] = useState<Pt[]>([]), [over, setOver] = useState<Pt | null>(null), [fault, setFault] = useState<Fault | null>(null);
  const lean = useCallback((q: Pt) => snap(p, q, p.length === 1 ? grain?.(...p[0]) : undefined), [p, grain]);
  const close = () => { const f = p.length < 3 ? 'small' : faultOf(p, limits.min, limits.max); if (f) setFault(f); else onDone(ringOf(p)); };
  const undo = () => { setP(p.slice(0, -1)); setFault(null); };
  const act = useRef({ tap: (_: PointerEvent) => {}, move: (_: PointerEvent) => {}, key: (_: KeyboardEvent) => {} });
  act.current = {
    tap: (e) => {
      const s = local(e), q = at(e); if (!q) return;
      const last = p.at(-1);
      if (p.length > 2 && (lengthOf(put(p[0]), s) < NEAR || lengthOf(put(last!), s) < NEAR)) return close();
      if (last && lengthOf(put(last), s) < NEAR) return;
      const next = [...p, lean(q)]; if (crosses(next, false)) return setFault('crossed');
      setP(next); setFault(null); setOver(null);
    },
    move: (e) => { if (e.pointerType === 'mouse' && !e.buttons) { const q = at(e), s = local(e); setOver(q && p.length > 2 && lengthOf(put(p[0]), s) < NEAR ? p[0] : q && lean(q)); } },
    key: (e) => {
      if ((e.target as HTMLElement).closest?.('input')) return;
      if (e.key === 'Escape') onCancel(); else if (e.key === 'Backspace') undo(); else if (e.key === 'Enter' && !(e.target as HTMLElement).closest?.('button')) close(); else return;
      e.preventDefault();
    },
  };
  useEffect(() => {
    const el = stage.surface.current!, held = new Set<number>(); let from: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => { held.add(e.pointerId); from = held.size === 1 && !e.button ? { x: e.clientX, y: e.clientY } : null; };   // two fingers are a pinch, not a corner
    const up = (e: PointerEvent) => { held.delete(e.pointerId); if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) <= 6) act.current.tap(e); from = null; };
    const lost = (e: PointerEvent) => { held.delete(e.pointerId); from = null; };
    const move = (e: PointerEvent) => act.current.move(e), out = () => setOver(null), key = (e: KeyboardEvent) => act.current.key(e);
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', lost); el.addEventListener('pointermove', move); el.addEventListener('pointerleave', out); addEventListener('keydown', key);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', lost); el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', out); removeEventListener('keydown', key); };
  }, [stage.surface]);

  const all = over && over !== p[0] ? [...p, over] : p, s = all.map(put), closing = !!over && over === p[0], area = all.length > 2 ? Math.abs(signedArea(all)) : 0;
  const say = fault ? FAULT[fault] : p.length === 0 ? 'Toca la primera esquina' : p.length < 3 ? 'Toca la siguiente esquina' : 'Cierra en la primera esquina';
  return <>
    <svg className="line" aria-hidden="true">
      {s.length > 2 && <path className="fill" d={`${path(s)}Z`} />}
      {s.length > 2 && !closing && <path className="open" d={path([s[s.length - 1], s[0]])} />}
      {s.length > 1 && <path className="side" d={path(s) + (closing ? 'Z' : '')} />}
      {s.slice(1).map((b, i) => <Side key={i} a={s[i]} b={b} m={lengthOf(all[i], all[i + 1])} />)}
      {s.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 0 && p.length > 2 ? 7 : 4} className={i === 0 ? 'first' : ''} data-near={i === 0 && closing} />)}
    </svg>
    <div className="linebar" role="group" aria-label="Dibujar el contorno">
      <p role="status" data-fault={!!fault}>{say}{area > 1 && !fault && <b>{square(area)}</b>}</p>
      {p.length > 0 && <button className="icononly" aria-label="Quitar la última esquina" title="Quitar la última esquina" onClick={undo}><UndoIcon /></button>}
      <button onClick={onCancel}>Cancelar</button>
      {p.length > 2 && <button className="main" onClick={close}>Cerrar</button>}
    </div>
  </>;
}

/** A closed line that can still change: drag a corner, or drag the inside to carry all of it. Arrow keys carry it a metre. */
export function EditLine({ stage, ring, limits, label, onReshape, onMove, onSettle }: { stage: Stage; ring: number[]; limits: Limits; label: string; onReshape: (ring: number[]) => void; onMove: (dx: number, dy: number) => void; onSettle: () => void }) {
  const { put, at } = useStage(stage), p = pairs(ring), s = p.map(put), from = useRef<Pt | null>(null);
  const grab = (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = at(e); }, drop = () => { if (from.current) { from.current = null; onSettle(); } };
  const carry = (e: React.PointerEvent) => { const a = from.current, b = a && at(e); if (a && b) { from.current = b; onMove(b[0] - a[0], b[1] - a[1]); } };
  const bend = (i: number) => (e: React.PointerEvent) => { const q = from.current && at(e); if (!q) return; const next = p.map((c, k) => (k === i ? q : c)); if (!faultOf(next, limits.min, limits.max)) onReshape(next.flat()); };
  return <svg className="line edit" onWheel={(e) => stage.surface.current?.dispatchEvent(new WheelEvent('wheel', e.nativeEvent))}>
    <path className="side carry" d={`${path(s)}Z`} tabIndex={0} role="button" aria-label={label} onPointerDown={grab} onPointerMove={carry} onPointerUp={drop} onPointerCancel={drop}
      onKeyDown={(e) => { const d = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, Pt>)[e.key]; if (d) { e.preventDefault(); onMove(...d); } }} />
    {p.length <= 16 && s.map(([x, y], i) => <g key={i} className="corner" onPointerDown={grab} onPointerMove={bend(i)} onPointerUp={drop} onPointerCancel={drop}><circle cx={x} cy={y} r="15" className="hit" /><circle cx={x} cy={y} r="4.5" /></g>)}
  </svg>;
}
