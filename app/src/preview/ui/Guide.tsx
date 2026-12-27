// A few steps shown once over the working page. Each may point at one control; nothing is blocked while it is open.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface Step { title: string; text: string; /** selector of the control it talks about */ target?: string; /** the page itself is part of what is shown: do not dim it */ clear?: boolean; /** runs when the step opens: let the page show it */ enter?: () => void; /** things to look at one after another; the page shows each as its turn comes */ parts?: { name: string; text: string; show: () => void }[] }
/** Remembers in this browser only. Where storage is blocked, the guide simply shows again. */
export const once = (key: string) => ({ seen: () => { try { return localStorage.getItem(key) !== null; } catch { return false; } }, keep: () => { try { localStorage.setItem(key, '1'); } catch { /* private window */ } } });

export function Guide({ steps, end, other, onOther, onClose }: { steps: Step[]; /** the last button, which leaves the reader with the page */ end: string; /** a second way out of the last step */ other: string; onOther: () => void; onClose: () => void }) {
  const [i, go] = useState(0), [part, setPart] = useState({ k: 0, chosen: false }), card = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), [box, setBox] = useState<{ x: number; y: number; hole: { left: number; top: number; width: number; height: number } | null } | null>(null), s = steps[i], last = i === steps.length - 1;
  useEffect(() => { s.enter?.(); setPart({ k: 0, chosen: false }); next.current?.focus({ preventScroll: true }); }, [i]);
  // each part takes its turn, once around, until the reader picks one
  useEffect(() => { s.parts?.[part.k]?.show(); if (!s.parts || part.chosen || part.k === s.parts.length - 1) return; const id = setTimeout(() => setPart((q) => ({ ...q, k: q.k + 1 })), 3200); return () => clearTimeout(id); }, [i, part]);
  useLayoutEffect(() => {
    const place = () => {
      const c = card.current!, stage = c.parentElement!.getBoundingClientRect(), t = s.target ? document.querySelector(s.target)?.getBoundingClientRect() : null, w = c.offsetWidth, h = c.offsetHeight, G = 14;
      const keep = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));
      const free = document.querySelector('.note, .dock')?.getBoundingClientRect(), mid = free ? free.left + free.width / 2 : stage.width / 2;
      if (!t) { const dock = document.querySelector('.dock')?.getBoundingClientRect(); setBox({ x: keep(mid - w / 2, 12, stage.width - w - 12), y: (dock?.top ?? stage.bottom) - stage.top - h - 24, hole: null }); return; }
      const hole = { left: t.left - stage.left - 4, top: t.top - stage.top - 4, width: t.width + 8, height: t.height + 8 };
      if (t.left - stage.left > w + 2 * G && t.height > stage.height * 0.25) { setBox({ x: t.left - stage.left - w - G - 4, y: keep(t.top - stage.top, 12, stage.height - h - 12), hole }); return; }   // a tall panel: beside it
      const above = t.top + t.height / 2 > stage.top + stage.height * 0.4;
      setBox({ x: keep(t.left - stage.left + t.width / 2 - w / 2, 12, stage.width - w - 12), y: above ? t.top - stage.top - h - G : t.bottom - stage.top + G, hole });
    };
    place(); const later = setTimeout(place, 350), target = s.target && document.querySelector(s.target), watch = new ResizeObserver(place); if (target) watch.observe(target); watch.observe(card.current!);
    addEventListener('resize', place); return () => { clearTimeout(later); watch.disconnect(); removeEventListener('resize', place); };
  }, [i]);
  return <>
    {box?.hole && <div className="hole" data-clear={!!s.clear} style={box.hole} aria-hidden="true" />}
    <div className="guide" ref={card} role="dialog" aria-labelledby="guide-title" aria-describedby="guide-text" style={box ? { transform: `translate(${Math.round(box.x)}px,${Math.round(box.y)}px)` } : { visibility: 'hidden' }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div key={i}><h2 id="guide-title">{s.title}</h2><p id="guide-text">{s.text}</p>
        {s.parts && <ul>{s.parts.map((q, k) => <li key={q.name}><button aria-pressed={k === part.k} onClick={() => setPart({ k, chosen: true })}><b>{q.name}</b><span>{q.text}</span></button></li>)}</ul>}</div>
      <div className="row"><span className="dots" role="img" aria-label={`Paso ${i + 1} de ${steps.length}`}>{steps.map((_, k) => <i key={k} data-on={k === i} />)}</span>
        <button onClick={last ? onOther : onClose}>{last ? other : 'Saltar'}</button><button className="main" ref={next} onClick={() => (last ? onClose() : go(i + 1))}>{last ? end : 'Siguiente'}</button></div>
    </div>
  </>;
}
