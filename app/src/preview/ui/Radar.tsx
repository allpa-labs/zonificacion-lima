// Readings from 0 to 100 around a centre: the fuller the shape, the better. Each name is a button to what is behind it.
import { useEffect, useRef, useState } from 'react';

export interface Spoke { id: string; name: string; /** null: no data */ value: number | null; onClick?: () => void }
const W = 248, H = 208, CX = W / 2, CY = 112, R = 66;
const at = (i: number, n: number, r: number): [number, number] => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; };
const ring = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Follow numbers smoothly, so the shape breathes with the hand that changes them. */
function useEased(to: number[]): number[] {
  const [now, set] = useState(() => to.map(() => 0)), cur = useRef(now), key = to.join();
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cur.current = to; set(to); return; }
    let id = 0, last = performance.now();
    const step = (t: number) => { const k = 1 - Math.exp(-Math.max(0, t - last) / 110); last = t; const next = cur.current.map((v, i) => (Math.abs(to[i] - v) < 0.3 ? to[i] : v + (to[i] - v) * k)); cur.current = next; set(next); if (next.some((v, i) => v !== to[i])) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [key]);
  return now;
}

export function Radar({ label, spokes, weakest }: { label: string; spokes: Spoke[]; /** the reading to look at first */ weakest?: string }) {
  const n = spokes.length, v = useEased(spokes.map((s) => s.value ?? 0)), pts = v.map((x, i) => at(i, n, (R * Math.max(4, x)) / 100));
  return <div className="radar" role="group" aria-label={label}>
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
      {[1, 0.75, 0.5, 0.25].map((k) => <polygon key={k} className={k === 1 ? 'edge' : 'web'} points={ring(spokes.map((_, i) => at(i, n, R * k)))} />)}
      {spokes.map((s, i) => { const [x, y] = at(i, n, R); return <path key={s.id} className={s.value === null ? 'none' : 'web'} d={`M${CX} ${CY}L${x.toFixed(1)} ${y.toFixed(1)}`} />; })}
      <polygon className="shape" points={ring(pts.filter((_, i) => spokes[i].value !== null))} />
      {spokes.map((s, i) => s.value !== null && <circle key={s.id} cx={pts[i][0]} cy={pts[i][1]} r={s.id === weakest ? 4.5 : 3} data-weak={s.id === weakest} />)}
    </svg>
    {spokes.map((s, i) => { const [x, y] = at(i, n, R + 28); return <button key={s.id} onClick={s.onClick} data-weak={s.id === weakest} style={{ left: `${(100 * x) / W}%`, top: `${(100 * y) / H}%` }} aria-label={`${s.name}: ${s.value === null ? 'sin dato' : `${s.value} de 100`}`}><b>{s.value === null ? '–' : Math.round(v[i])}</b>{s.name}</button>; })}
  </div>;
}
