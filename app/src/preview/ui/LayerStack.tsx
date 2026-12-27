// The looks as a small stack of pictures: the one in use in front, the others behind. Opening it fans them out.
import { useEffect, useRef, useState } from 'react';
import { LayersIcon } from './icons.tsx';

export interface Layer<T extends string> { id: T; name: string; picture: string }

export function LayerStack<T extends string>({ label, layers, value, onChange }: { label: string; layers: Layer<T>[]; value: T; onChange: (v: T) => void }) {
  const [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector<HTMLElement>('[aria-pressed=true]')?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); };
  }, [open]);
  const behind = layers.filter((l) => l.id !== value);
  return <div className="stack" ref={box} data-open={open} role="group" aria-label={label} style={{ '--n': layers.length } as React.CSSProperties}>
    {layers.map((l) => {
      const front = l.id === value, at = front ? 0 : behind.indexOf(l) + 1;
      return <button key={l.id} aria-pressed={front} aria-expanded={front ? open : undefined} aria-label={front && !open ? `${label}: ${l.name}. Ver los otros` : l.name}
        tabIndex={front || open ? 0 : -1} aria-hidden={!front && !open} style={{ '--i': at, zIndex: layers.length - at } as React.CSSProperties}
        onClick={() => { if (!open) setOpen(true); else { onChange(l.id); setOpen(false); } }}>
        <img src={l.picture} alt="" draggable={false} /><span>{l.name}</span>{front && <em><LayersIcon /></em>}
      </button>;
    })}
  </div>;
}
