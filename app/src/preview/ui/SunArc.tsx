// The hour as the sun's path over the horizon. A real range input lies on top, so touch and keyboard work as usual.
import { SEASONS, type Season } from '../../city/season.ts';

const W = 112, H = 40, R = 48;
export function SunArc({ hour, season, onSeason, onChange, from = 7, to = 17 }: { hour: number; season: Season; onSeason: (s: Season) => void; onChange: (h: number) => void; from?: number; to?: number }) {
  const at = (hour - from) / (to - from), spot = (t: number) => [W / 2 - R * Math.cos(t * Math.PI), H - 5 - 29 * Math.sin(t * Math.PI)], [x, y] = spot(at);
  const path = (a: number, b: number) => Array.from({ length: 33 }, (_, i) => spot(a + ((b - a) * i) / 32)).map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
  const time = `${Math.floor(hour)}:${hour % 1 ? '30' : '00'}`;
  return <div className="arc"><label>
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><path d={path(0, 1)} className="rest" /><path d={path(0, at)} className="done" /><path d={`M2 ${H - 5}H${W - 2}`} className="horizon" /><circle cx={x} cy={y} r="10" className="glow" /><circle cx={x} cy={y} r="5.5" className="sun" /></svg>
    <output>Sol, {time}</output>
    <input type="range" min={from} max={to} step={0.5} value={hour} aria-label="Hora del día" aria-valuetext={time} onChange={(e) => onChange(+e.target.value)} />
  </label><div className="days" role="group" aria-label="Día del año">{SEASONS.map((s) => <button key={s.id} aria-pressed={s.id === season} aria-label={s.text} onClick={() => onSeason(s.id)}>{s.id}</button>)}</div></div>;
}
