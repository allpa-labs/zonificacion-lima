import { useState } from 'react';
import { useApp } from '../state/store';
import { phone } from '../ui/feedback';
import { baseFor } from './registry';

export function Legend() {
  const mode = useApp((s) => s.mode), view = useApp((s) => s.view);
  const [open, setOpen] = useState(() => !phone());
  return (
    <div className={`mleg${open ? '' : ' closed'}`} id="mleg">
      <button className="legbtn" id="legbtn" aria-expanded={open} aria-controls="legbody" onClick={() => setOpen(!open)}>Leyenda</button>
      <div id="legbody">{baseFor(mode).legend?.({ view, mode })}</div>
    </div>
  );
}
