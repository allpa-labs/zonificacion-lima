// Beside the cursor: what it is over, and what a click would do. It keeps inside the stage and never takes the pointer.
import { useEffect, useRef, type RefObject } from 'react';

export function Tag({ stage, title, hint }: { stage: RefObject<HTMLElement | null>; title: string; hint: string }) {
  const tag = useRef<HTMLDivElement>(null);
  return <><Follow stage={stage} tag={tag} />{title && <div className="tag" ref={tag} aria-hidden="true"><b>{title}</b><span>{hint}</span></div>}</>;
}
/** Remembers where the mouse is even while there is nothing to say, so the first label appears in its place. */
function Follow({ stage, tag }: { stage: RefObject<HTMLElement | null>; tag: RefObject<HTMLDivElement | null> }) {
  const at = useRef<[number, number]>([0, 0]);
  const put = () => { const o = tag.current, s = stage.current; if (!o || !s) return; const [x, y] = at.current, w = o.offsetWidth, h = o.offsetHeight; o.style.transform = `translate(${x + 16 + w > s.clientWidth - 8 ? x - w - 12 : x + 16}px,${y + 18 + h > s.clientHeight - 8 ? y - h - 10 : y + 18}px)`; };
  useEffect(() => {
    const s = stage.current!, move = (e: PointerEvent) => { const r = s.getBoundingClientRect(); at.current = [e.clientX - r.left, e.clientY - r.top]; put(); };
    s.addEventListener('pointermove', move); return () => s.removeEventListener('pointermove', move);
  }, []);
  useEffect(put);
  return null;
}
