// Count the floors of one building from a street photo. The count shows in the model at once and stays in this browser;
// OpenStreetMap is where it reaches everybody else.
import { useState } from 'react';
import { MOST_FLOORS } from '../city/counts.ts';
import { floorsOf } from '../city/figures.ts';
import type { Building } from '../city/types.ts';
import { editURL, photoURL } from '../ui/links.ts';
import { Actions } from './ui/controls.tsx';
import { CloseIcon, CountIcon, LinkIcon, MinusIcon, PlusIcon } from './ui/icons.tsx';
import { floorsText } from './words.ts';

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
const dateText = (d: string) => { const [y, m] = d.split('-').map(Number); return m ? `${MONTHS[m - 1]} de ${y}` : String(y); };
/** The photo inside the page. Mapillary serves it, so it loads only here, where the reader asked for it. */
const embedURL = (id: string) => `https://www.mapillary.com/embed?image_key=${encodeURIComponent(id)}&style=photo`;

export function CountPanel({ b, total, onSave, onNext, onClose }: { b: Building; /** counts kept in this browser */ total: number; /** false when the browser could not keep it */ onSave: (floors: number) => boolean; /** null when nothing near is waiting */ onNext: (() => void) | null; onClose: () => void }) {
  const [n, setN] = useState(() => Math.min(MOST_FLOORS, floorsOf(b.h))), [saved, setSaved] = useState<'no' | 'kept' | 'loose'>('no'), set = (v: number) => { setN(Math.max(1, Math.min(MOST_FLOORS, v))); setSaved('no'); };
  const old = b.photo && +b.photo[1].slice(0, 4) < 2022;
  return <>
    <div className="top"><h2>¿Cuántos pisos ves?</h2><button className="round" aria-label="Dejar de contar" onClick={onClose}><CloseIcon /></button></div>
    {b.photo ? <figure className="photo"><iframe key={b.photo[0]} src={embedURL(b.photo[0])} title="Foto de la calle" loading="lazy" allow="fullscreen" referrerPolicy="no-referrer" /><figcaption>{dateText(b.photo[1])}{old ? ', puede haber cambiado' : ''}. <a href={photoURL(b.photo[0], b.photo[2])} target="_blank" rel="noopener">Abrir en Mapillary</a></figcaption></figure>
      : <p>No hay foto de la calle cerca de este edificio. Si lo conoces o pasas por ahí, cuéntalo.</p>}
    <div className="stepper" role="group" aria-label="Pisos"><button aria-label="Un piso menos" disabled={n <= 1} onClick={() => set(n - 1)}><MinusIcon /></button>
      <input inputMode="numeric" aria-label="Número de pisos" value={n} onFocus={(e) => e.target.select()} onChange={(e) => { const v = parseInt(e.target.value, 10); if (Number.isFinite(v)) set(v); }} onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); set(n + 1); } else if (e.key === 'ArrowDown') { e.preventDefault(); set(n - 1); } }} />
      <button aria-label="Un piso más" disabled={n >= MOST_FLOORS} onClick={() => set(n + 1)}><PlusIcon /></button>
      <button className="main" disabled={saved !== 'no'} onClick={() => setSaved(onSave(n) ? 'kept' : 'loose')}>{saved === 'no' ? 'Guardar' : 'Guardado'}</button></div>
    {saved === 'no' ? <p>Cuenta desde la vereda, con el primer piso. No cuentes la azotea ni el tanque de agua.</p>
      : <p role="status">{floorsText(n)}. {saved === 'kept' ? `Por ahora solo se ve en este navegador${total > 1 ? `, con otros ${total - 1} que contaste` : ''}.` : 'Tu navegador no guarda datos: se perderá al cerrar la página.'} Para que lo vea todo el mundo, escríbelo en OpenStreetMap.</p>}
    <Actions items={[saved !== 'no' && !!b.osm && { name: 'Pasarlo a OpenStreetMap', icon: LinkIcon, onClick: () => { open(editURL(b.osm!, b.photo?.[0]), '_blank', 'noopener'); } }, !!onNext && { name: saved === 'no' ? 'Saltar al siguiente' : 'Contar otro cerca', icon: CountIcon, onClick: onNext }]} />
  </>;
}
