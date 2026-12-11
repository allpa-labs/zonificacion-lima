import { useEffect } from 'react';
import { hideSheet, lastAutoScroll, useSheet } from './feedback';

export function Sheet() {
  const s = useSheet();
  // the summary goes away once the person scrolls down to the cards (not while we scroll the map back into view)
  useEffect(() => {
    const on = () => {
      const m = document.getElementById('map');
      if (useSheet.getState().open && Date.now() - lastAutoScroll() > 1500 && m && m.getBoundingClientRect().bottom < 60) hideSheet();
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  if (!s.open) return null;
  return (
    <div className="sheet" id="sheet">
      <div className="t" id="sheet-t">
        {s.msg != null ? s.msg : <>{s.num ? <><b>{s.num}</b> {s.small}</> : null}{s.text ? <>{s.num ? <br /> : null}{s.text}</> : null}{s.bld ? <><br />{s.bld}</> : null}</>}
      </div>
      {s.msg == null ? <button className="go" id="sheet-go" onClick={() => { const el = s.target; hideSheet(); el?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Ver detalle</button> : null}
      <button className="x" id="sheet-x" aria-label="Cerrar" onClick={hideSheet}>×</button>
    </div>
  );
}
