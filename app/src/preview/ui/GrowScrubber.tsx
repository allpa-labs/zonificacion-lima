// Today to allowed as a small elevation of the neighbourhood. Drag it and the drawing and the model rise together.
// --g (0 to 1) is set on the document by the scene, so the bars never wait for React.
import type { Mix } from '../../city/figures.ts';

const BARS = 34, TALL = 18;
export function GrowScrubber({ mix, allowed, onHold, onSettle }: { mix: Mix[]; allowed: boolean; onHold: (v: number) => void; onSettle: (allowed: boolean) => void }) {
  const settle = (el: HTMLInputElement) => onSettle(+el.value > 0.5);
  return <div className="grow" role="group" aria-label="Momento">
    <button aria-pressed={!allowed} onClick={() => onSettle(false)}>Hoy</button>
    <div className="skyline">
      <div className="bars" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => {
        const m = mix[(i * 37 + 11) % 100], now = Math.min(1, (m?.now ?? 2) / TALL), more = Math.min(1, (m?.allowed ?? 2) / TALL) - now;
        return <i key={i} style={{ '--now': now, '--more': Math.max(0, more) } as React.CSSProperties} />;
      })}</div>
      <span className="playhead" aria-hidden="true" />
      <input type="range" min={0} max={1} step={0.01} key={String(allowed)} defaultValue={allowed ? 1 : 0} aria-label="De hoy a lo permitido" aria-valuetext={allowed ? 'Lo permitido' : 'Hoy'}
        onInput={(e) => onHold(+e.currentTarget.value)} onPointerUp={(e) => settle(e.currentTarget)} onPointerCancel={(e) => settle(e.currentTarget)}
        onKeyDown={(e) => { const up = ['ArrowRight', 'ArrowUp', 'End'].includes(e.key), down = ['ArrowLeft', 'ArrowDown', 'Home'].includes(e.key); if (up || down) { e.preventDefault(); onSettle(up); } }} />
    </div>
    <button aria-pressed={allowed} onClick={() => onSettle(true)}>Lo permitido</button>
  </div>;
}
