// One page to print, hang in a lobby or attach to a letter: the picture, the answer, the numbers, what they rest on, and
// a link and a code that open the same scene. On screen it is shown as the paper it will be.
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef } from 'react';
import { Compare, Key, Stats } from './ui/controls.tsx';
import { CloseIcon, LinkIcon, SheetIcon } from './ui/icons.tsx';

export interface Summary {
  /** the question the page answers, the place, and the answer */
  about: string; place: string; value: string; says: string;
  compare?: { heads: [string, string]; rows: [string, string, string][] }; rows?: [string, string][]; /** what the colours of the picture mean */ key?: [string, string][];
  /** what it rests on, one sentence each */ notes: string[];
}
/** The code as one path of unit squares. Past what a code can hold the page still carries the link. */
function Code({ url }: { url: string }) {
  const q = useMemo(() => { try { const c = qrcode(0, 'M'); c.addData(url); c.make(); const n = c.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (c.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return { n, d }; } catch { return null; } }, [url]);
  return q && <svg className="code" viewBox={`0 0 ${q.n} ${q.n}`} role="img" aria-label="Código QR del enlace" shapeRendering="crispEdges"><path d={q.d} /></svg>;
}
const today = () => new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' });

export function Sheet({ s, picture, url, onLink, onClose }: { s: Summary; picture: string; url: string; onLink: () => void; onClose: () => void }) {
  const first = useRef<HTMLButtonElement>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { const was = document.activeElement as HTMLElement | null; first.current?.focus({ preventScroll: true }); return () => was?.focus?.({ preventScroll: true }); }, []);
  /** The page behind waits: focus goes round inside, and Escape closes only this. */
  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; } if (e.key !== 'Tab') return;
    const all = [...box.current!.querySelectorAll<HTMLElement>('button,a[href]')], i = all.indexOf(document.activeElement as HTMLElement), to = e.shiftKey ? i - 1 : i + 1;
    if (to < 0 || to >= all.length) { e.preventDefault(); all[(to + all.length) % all.length].focus(); }
  };
  return <div className="sheet" ref={box} role="dialog" aria-modal="true" aria-label="Resumen de una página" onKeyDown={key} onPointerDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="sheetbar"><button className="main" ref={first} onClick={() => print()}><SheetIcon />Imprimir o guardar PDF</button><button onClick={onLink}><LinkIcon />Copiar enlace</button><button className="icononly" aria-label="Cerrar el resumen" onClick={onClose}><CloseIcon /></button></div>
    <article className="paper">
      <header><b>Alto</b><span>{s.place}</span><time>{today()}</time></header>
      <img src={picture} alt={`Modelo 3D de ${s.place}`} />
      {s.key && <Key items={s.key} />}
      <div className="answer"><h1>{s.about}</h1><p className="headline"><strong>{s.value}</strong><span>{s.says}</span></p></div>
      {s.compare && <Compare {...s.compare} />}
      {s.rows && <Stats rows={s.rows} />}
      <footer><div><h2>En qué se basa</h2><ul>{s.notes.map((n) => <li key={n}>{n}</li>)}</ul><p>Informativo. Lo que vale para un lote es el Certificado de Parámetros de su municipalidad.</p></div><div className="open"><Code url={url} /><span>Ábrelo en 3D</span></div></footer>
    </article>
  </div>;
}
