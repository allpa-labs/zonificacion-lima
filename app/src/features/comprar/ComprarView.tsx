import { formFloors, formInputs, useApp } from '../../state/store';
import { BuyerResult } from './BuyerResult';
import { StreetSearch } from './StreetSearch';

export function ComprarView({ onPicked }: { onPicked: () => void }) {
  const { D, R, cur, form, example, prompt, setForm } = useApp();
  const onVis = () => {
    setForm({ vis: true });
    setTimeout(() => {
      const h = [...document.querySelectorAll('#buyer h3')].find((h) => /vivienda de interés social/i.test(h.textContent || ''));
      h?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };
  return (
    <>
      <p className="intro">Busca la calle del proyecto o toca el mapa, y escribe los pisos que anuncia la constructora.</p>
      <label htmlFor="q">Calle</label>
      <StreetSearch onPicked={onPicked} />
      <div className="row3">
        <div><label htmlFor="fl">Pisos anunciados</label><input type="number" id="fl" min="1" max="60" inputMode="numeric" value={form.fl} onChange={(e) => setForm({ fl: e.target.value })} /></div>
        <div><label htmlFor="lot">Lote (m²)</label><input type="number" id="lot" min="50" max="20000" inputMode="numeric" placeholder="opcional" value={form.lot} onChange={(e) => setForm({ lot: e.target.value })} /></div>
        <div><label htmlFor="w">Ancho vía (m)</label><input type="number" id="w" min="4" max="120" inputMode="decimal" placeholder="auto" value={form.w} onChange={(e) => setForm({ w: e.target.value })} /></div>
      </div>
      <label className="chk"><input type="checkbox" id="park" checked={form.park} onChange={(e) => setForm({ park: e.target.checked })} /> El lote da a un parque</label>
      <label className="chk"><input type="checkbox" id="vis" checked={form.vis} onChange={(e) => setForm({ vis: e.target.checked })} /> Se vende como vivienda de interés social (VIS)</label>
      <div id="buyer" aria-live="polite">
        {prompt ? <div className="card"><h3>{prompt.title}</h3><p style={{ margin: 0 }}>{prompt.text}</p></div>
          : D && R && cur ? <BuyerResult D={D} R={R} cur={cur} inp={formInputs(form)} F={formFloors(form)} example={example} onFill={(n) => setForm({ fl: String(n) })} onVis={onVis} />
          : <div className="empty"><b>Elige un lugar</b>Busca una calle o toca el mapa.</div>}
      </div>
      <details className="mock" aria-label="Maqueta de la capa comunitaria">
        <summary>Opiniones de residentes (maqueta)</summary>
        <p className="soft">En el prototipo no hay opiniones ni se guarda nada. Así preguntaría a quien ya vive en el edificio:</p>
        <div className="q"><span>¿Se entregó en la fecha prometida?</span><span className="stars">☆☆☆☆☆</span></div>
        <div className="q"><span>¿Los acabados coinciden con lo ofrecido?</span><span className="stars">☆☆☆☆☆</span></div>
        <div className="q"><span>¿La constructora atendió los reclamos?</span><span className="stars">☆☆☆☆☆</span></div>
        <div className="q"><span>¿Tiene conformidad de obra e independización?</span><span className="stars">sí · no · no sé</span></div>
        <button className="pri" disabled>Publicar opinión (no disponible)</button>
        <p className="soft" style={{ margin: '8px 0 0' }}>Para publicarla haría falta verificar que vives allí, moderar el contenido y dar a la constructora derecho a responder.</p>
      </details>
    </>
  );
}
