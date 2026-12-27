// A few steps shown once over the working page. Each may point at one control; nothing is blocked while it is open.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface Step { title: string; text: string; /** selector of the control it talks about */ target?: string; /** runs when the step opens: let the page show it */ enter?: () => void }
/** Remembers in this browser only. Where storage is blocked, the guide simply shows again. */
export const once = (key: string) => ({ seen: () => { try { return localStorage.getItem(key) !== null; } catch { return false; } }, keep: () => { try { localStorage.setItem(key, '1'); } catch { /* private window */ } } });

export function Guide({ steps, act, onAct, onClose }: { steps: Step[]; /** the last button: start doing it */ act: string; onAct: () => void; onClose: () => void }) {
  const [i, go] = useState(0), card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), [box, setBox] = useState<{ x: number; y: number; hole: { left: number; top: number; width: number; height: number } | null } | null>(null), s = steps[i], last = i === steps.length - 1;
  useEffect(() => { s.enter?.(); next.current?.focus({ preventScroll: true }); }, [i]);
  useLayoutEffect(() => {
    const place = () => {
      const c = card.current!, stage = c.parentElement!.getBoundingClientRect(), t = s.target ? document.querySelector(s.target)?.getBoundingClientRect() : null, w = c.offsetWidth, h = c.offsetHeight, G = 14;
      const keep = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));
      const free = document.querySelector('.note, .dock')?.getBoundingClientRect(), mid = free ? free.left + free.width / 2 : stage.width / 2;
      if (!t) { const dock = document.querySelector('.dock')?.getBoundingClientRect(); setBox({ x: keep(mid - w / 2, 12, stage.width - w - 12), y: (dock?.top ?? stage.bottom) - stage.top - h - 24, hole: null }); return; }
      const above = t.top + t.height / 2 > stage.top + stage.height * 0.4;
      setBox({ x: keep(t.left - stage.left + t.width / 2 - w / 2, 12, stage.width - w - 12), y: above ? t.top - stage.top - h - G : t.bottom - stage.top + G, hole: { left: t.left - stage.left - 4, top: t.top - stage.top - 4, width: t.width + 8, height: t.height + 8 } });
    };
    place(); const later = setTimeout(place, 350); addEventListener('resize', place); return () => { clearTimeout(later); removeEventListener('resize', place); };
  }, [i]);
  return <>
    {box?.hole && <div className="hole" style={box.hole} aria-hidden="true" />}
    <div className="guide" ref={card} role="dialog" aria-labelledby="guide-title" aria-describedby="guide-text" style={box ? { transform: `translate(${Math.round(box.x)}px,${Math.round(box.y)}px)` } : { visibility: 'hidden' }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div key={i}><h2 id="guide-title">{s.title}</h2><p id="guide-text">{s.text}</p></div>
      <div className="row"><span className="dots" role="img" aria-label={`Paso ${i + 1} de ${steps.length}`}>{steps.map((_, k) => <i key={k} data-on={k === i} />)}</span>
        <button onClick={onClose}>{last ? 'Explorar' : 'Saltar'}</button><button className="main" ref={next} onClick={() => (last ? onAct() : go(i + 1))}>{last ? act : 'Siguiente'}</button></div>
    </div>
  </>;
}
