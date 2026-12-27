// Two ways to take the scene elsewhere, behind one small button.
import { useEffect, useRef, useState } from 'react';
import { LinkIcon, SheetIcon, ShareIcon } from './icons.tsx';

export function ShareMenu({ onLink, onSheet }: { onLink: () => void; onSheet: () => void }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); box.current?.querySelector('button')?.focus(); } };
    addEventListener('pointerdown', away, true); addEventListener('keydown', key, true);
    return () => { removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); };
  }, [open]);
  const pick = (f: () => void) => () => { setOpen(false); f(); };
  return <div className="share" ref={box}>
    <button className="tool" aria-label="Compartir" title="Compartir" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen(!open)}><ShareIcon /></button>
    {open && <div className="found" role="menu"><button role="menuitem" autoFocus onClick={pick(onLink)}><LinkIcon />Copiar enlace</button><button role="menuitem" onClick={pick(onSheet)}><SheetIcon />Resumen de una página</button></div>}
  </div>;
}
