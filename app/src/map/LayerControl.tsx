import { useApp } from '../state/store';
import { baseFor } from './registry';

/** The base-layer toggle and the legend of the active base layer. */
export function LayerControl() {
  const mode = useApp((s) => s.mode), setMode = useApp((s) => s.setMode);
  return (
    <div className="mapbar" role="group" aria-label="Capa del mapa">
      {(['z', 'h'] as const).map((m) => <button key={m} id={`m-${m}`} aria-pressed={mode === m} onClick={() => setMode(m)}>{baseFor(m).label}</button>)}
    </div>
  );
}
