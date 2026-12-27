// A label that stands on a building in the model. With onPull it is a handle: drag it up and the building follows.
import { useRef, type Ref } from 'react';
import { PullIcon } from './icons.tsx';

export function Pin({ ref, text, floors, perFloor, onPull, onSettle }: { ref: Ref<HTMLDivElement>; text: string; floors?: number; /** pixels one floor takes on screen */ perFloor?: () => number; onPull?: (floors: number) => void; onSettle?: () => void }) {
  const from = useRef<{ y: number; floors: number; px: number } | null>(null), keep = (n: number) => Math.max(1, Math.min(30, Math.round(n)));
  const end = () => { if (from.current) { from.current = null; onSettle?.(); } };
  return <div className="pin" ref={ref}>{onPull
    ? <button role="slider" aria-label="Altura de tu edificio" aria-orientation="vertical" aria-valuemin={1} aria-valuemax={30} aria-valuenow={floors} aria-valuetext={text}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = { y: e.clientY, floors: floors!, px: Math.max(4, perFloor!()) }; }}
      onPointerMove={(e) => { const f = from.current; if (f) onPull(keep(f.floors + (f.y - e.clientY) / f.px)); }} onPointerUp={end} onPointerCancel={end}
      onKeyDown={(e) => { const d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (d) { e.preventDefault(); onPull(keep(floors! + d)); } }} onKeyUp={onSettle}><PullIcon />{text}</button>
    : <span>{text}</span>}</div>;
}
