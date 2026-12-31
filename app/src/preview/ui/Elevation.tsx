// One building seen from the side, floor by floor: what stands, what zoning allows, and the most any lot reaches.
// With onChange it is also the control: drag up or down to set the floors.
export function Elevation({ now, allowed, most, value, onChange, onSettle, label = 'Pisos de tu edificio' }: { label?: string; now?: number; allowed?: number; most?: number; value?: number; onChange?: (floors: number) => void; onSettle?: () => void }) {
  const top = onChange ? 30 : Math.max(10, (now ?? 0) + 2, (allowed ?? 0) + 2, (most ?? 0) + 2), H = 150, u = H / top, y = (f: number) => H - f * u;
  const roof = allowed && Math.max(allowed, most ?? 0);
  const lines = (from: number, to: number) => Array.from({ length: Math.max(0, Math.round(to - from) - 1) }, (_, i) => `M0 ${y(from + i + 1)}H52`).join('');
  const solid = Math.min(top, value ?? now ?? 0), limit = most && allowed && most > allowed ? most : undefined;
  return <div className="elevation" data-live={!!onChange}>
    <svg viewBox={`-1 -1 84 ${H + 3}`} aria-hidden="true">
      {onChange && <path className="track" d={`M0 ${H}V0.5H52V${H}`} />}
      {!onChange && allowed && allowed > solid && <g className="may"><rect x="0" y={y(allowed)} width="52" height={(allowed - solid) * u} /><path d={lines(solid, allowed)} /></g>}
      <g className={onChange ? 'mine' : 'stands'}><rect x="0" y={y(solid)} width="52" height={solid * u} /><path d={lines(0, solid)} />{onChange && roof && solid > roof && <rect className="over" x="0" y={y(solid)} width="52" height={(solid - roof) * u} />}</g>
      {onChange && <rect className="grip" x="17" y={y(solid) - 2.5} width="18" height="5" rx="2.5" />}
      {onChange && allowed && <path className="mark" d={`M-1 ${y(allowed)}H58`} />}{limit && <path className="mark far" d={`M-1 ${y(limit)}H58`} />}
      <path className="ground" d={`M-1 ${H + 0.5}H83`} />
      {allowed && <text x="63" y={y(allowed) + 4}>{allowed}</text>}{limit && (limit - allowed!) * u > 12 && <text x="63" y={y(limit) + 4} className="far">{limit}</text>}{!onChange && now && (!allowed || (allowed - now) * u > 12) && <text x="63" y={y(now) + 4}>{now}</text>}
    </svg>
    {onChange && <input type="range" min={1} max={30} value={Math.min(30, value ?? 1)} aria-label={label} aria-valuetext={`${value} pisos`} onChange={(e) => onChange(+e.target.value)} onPointerUp={onSettle} onKeyUp={onSettle} />}
  </div>;
}
