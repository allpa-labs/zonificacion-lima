// Which way is north and how long are 100 metres. Both follow the model on every frame, without waiting for React.
import type { Ref } from 'react';
export const SCALE = 100;
export function Compass({ ref, onNorth }: { ref: Ref<HTMLDivElement>; onNorth: () => void }) {
  return <div className="compass" ref={ref}><button aria-label="Poner el norte arriba" title="Norte arriba" onClick={onNorth}><svg viewBox="0 0 28 28" aria-hidden="true"><path d="M14 4 18.5 15H9.5z" fill="currentColor" /><text x="14" y="25" textAnchor="middle">N</text></svg></button><span><i />{SCALE} m</span></div>;
}
