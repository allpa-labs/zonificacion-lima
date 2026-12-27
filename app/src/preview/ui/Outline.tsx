// Lines that lie on the ground and follow the view: where a change of zoning applies.
import { useEffect, useRef } from 'react';
import type { Stage } from './Polyline.tsx';

/** Rings in metres. Written straight to the DOM on every frame, so React never runs while the model turns. */
export function Outline({ stage, rings }: { stage: Stage; rings: number[][] }) {
  const line = useRef<SVGPathElement>(null), { surface, screen, follow } = stage;
  useEffect(() => {
    const draw = () => { const el = surface.current, p = line.current; if (!el || !p) return; const w = el.clientWidth, h = el.clientHeight; p.setAttribute('d', rings.map((r) => { let d = ''; for (let i = 0; i < r.length; i += 2) { const [u, v] = screen(r[i], r[i + 1]); d += `${i ? 'L' : 'M'}${(u * w).toFixed(1)} ${(v * h).toFixed(1)}`; } return `${d}Z`; }).join('')); };
    draw(); return follow(draw);
  }, [surface, screen, follow, rings]);
  return <svg className="line outline" aria-hidden="true"><path ref={line} /></svg>;
}
