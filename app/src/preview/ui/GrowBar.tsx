// What would the neighbourhood look like if it grew as zoning allows? The sentence and both figures follow the hand.
// Each bar is one building. --g (0 to 1) is set on the document by the scene, so the bars never wait for React.
import type { Mix } from '../../city/figures.ts';

const BARS = 46, TALL = 18;
const one = (v: number) => v.toLocaleString('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export function GrowBar({ n, mix, now, then, homes, counted, partial, grown, onHold, onGo }: { /** buildings around */ n: number; mix: Mix[]; /** average floors today and at the zoning height */ now: number; then: number; homes: number; /** buildings whose floors somebody counted */ counted?: number; /** some data did not arrive, so no figure is right */ partial?: boolean; grown: number; onHold: (v: number) => void; onGo: (v: 0 | 1) => void }) {
  const pct = Math.round(grown * 100), say = pct === 0 ? 'Así es el barrio hoy' : pct === 100 ? 'Si se construye todo lo permitido' : `Si se construye el ${pct} % de lo que falta`;
  const floors = now + (then - now) * grown, more = Math.round((homes * grown) / 10) * 10;
  return <div className="grow" role="group" aria-label="Cuánto crecería el barrio">
    <h2>{say}</h2>
    {partial ? <p>Faltan datos</p> : <dl><div><dd>{one(floors)}</dd><dt>pisos en promedio</dt></div>{pct === 0 ? <div><dd>{n.toLocaleString('es-PE')}</dd><dt>edificios{counted === undefined ? '' : `, ${counted} contados`}</dt></div> : <div><dd>+{more.toLocaleString('es-PE')}</dd><dt>viviendas nuevas</dt></div>}</dl>}
    <div className="skyline">
      <div className="bars" aria-hidden="true">{Array.from({ length: BARS }, (_, i) => {
        const m = mix[(i * 37 + 11) % 100], a = Math.min(1, (m?.now ?? 2) / TALL), b = Math.min(1, (m?.allowed ?? 2) / TALL) - a;
        return <i key={i} style={{ '--now': a, '--more': Math.max(0, b) } as React.CSSProperties} />;
      })}</div>
      <span className="playhead" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m9 8-4 4 4 4M15 8l4 4-4 4" /></svg></span>
      <input type="range" min={0} max={1} step={0.01} value={grown} aria-label="De hoy a lo permitido" aria-valuetext={`${say}: ${one(floors)} pisos en promedio${pct ? `, ${more} viviendas nuevas` : ''}`}
        onChange={(e) => { const v = +e.target.value; onHold(v < 0.03 ? 0 : v > 0.97 ? 1 : v); }}
        onKeyDown={(e) => { const d = ['ArrowRight', 'ArrowUp'].includes(e.key) ? 0.1 : ['ArrowLeft', 'ArrowDown'].includes(e.key) ? -0.1 : 0; if (d) { e.preventDefault(); onHold(Math.max(0, Math.min(1, Math.round((grown + d) * 10) / 10))); } }} />
    </div>
    <div className="ends"><button aria-pressed={pct === 0} onClick={() => onGo(0)}><i />Hoy</button><button aria-pressed={pct === 100} onClick={() => onGo(1)}><i />Lo permitido</button></div>
  </div>;
}
