// The Comprar result (old renderBuyer): verdict, routes ladder, VIS, impact, location, steps and what to ask for.
import { carsOf } from '../../city/flow.ts';
import { assess, rangeTxt, visRoute, zoneLead, type Assessment, type Ctx, type Outcome, type Route } from '../../domain/engine';
import { fmt } from '../../domain/geometry';
import { homeShare } from '../../city/lot';
import { impact } from '../../domain/impact';
import { at } from '../../domain/dataset';
import type { Dataset, Inputs, Rules } from '../../domain/types';
import { Ext } from '../../ui/Ext';
import { CERT_URL, osmWayURL, SUNARP_URL, TRANSP_URL } from '../../ui/links';
import { Headline, LocationList, OrdinanceTable, Steps, ZonesNote } from '../../ui/results';

export interface BuyerProps {
  D: Dataset; R: Rules; cur: Ctx; inp: Inputs; F: number | null; example: boolean;
  onFill?: (floors: number) => void; onVis?: () => void;
}

function Ladder({ rt, F }: { rt: Route[]; F: number | null }) {
  if (!rt.length) return null;
  const first = F ? rt.find((r) => r.n >= F) : null;
  const li = rt.map((r) => (
    <li key={r.k} className={`${F && r.n < F ? 'short' : ''}${r === first ? ' reach' : ''}`}>
      <span>{r.label}</span><b>{r.n}</b>{r === first && r.k !== 'base' ? <span className="s">{r.doc}</span> : null}
    </li>
  ));
  if (F) {
    const i = rt.findIndex((r) => r.n >= F);
    li.splice(i < 0 ? li.length : i, 0, <li key="you" className="you"><span>Anunciado</span><b>{F}</b></li>);
  }
  return <ol className="ladder" aria-label="Pisos por regla">{li}</ol>;
}

function BuildingConfirm({ c, F, via, onFill }: { c: Ctx; F: number | null; via?: string; onFill?: (n: number) => void }) {
  const b = c.bld;
  if (!b || !b.lv) return null;
  const who = via === 'geo' ? `Tu ubicación cae en un edificio de ${b.lv} pisos` : via === 'addr' ? `Marcamos un edificio de ${b.lv} pisos`
    : via === 'link' ? `El punto marcado está en un edificio de ${b.lv} pisos` : `Tocaste un edificio de ${b.lv} pisos`;
  const off = F && Math.abs(F - b.lv) >= Math.max(3, 0.2 * Math.max(F, b.lv));
  return (
    <div className="bldq" data-bldsum={`${who} según OpenStreetMap${off ? `, no de ${F}` : ''}. ¿Es el tuyo?`}>
      {who} según <Ext href={osmWayURL(b.id)}>OpenStreetMap</Ext>. ¿Es el tuyo?
      {!F ? <><br /><button type="button" className="sec" onClick={() => onFill?.(b.lv!)}>Usar {b.lv} pisos</button></> : null}
      {off ? <><br /><b>Escribiste {F} pisos y este edificio tiene {b.lv}.</b> Puede que hayas tocado otro edificio: si es así, toca el tuyo en el mapa.</> : null}
    </div>
  );
}

function VisCard({ D, R, c, o, F, rt, inp, onVis }: { D: Dataset; R: Rules; c: Ctx; o: Outcome; F: number | null; rt: Route[]; inp: Inputs; onVis?: () => void }) {
  const V = R.vis, v = visRoute(D, R, c, inp);
  if (!V || !v) return null;
  const atn3 = !!v.na, usesVis = rt.some((r) => r.k === 'vis' && F && r.n >= F && !rt.some((x) => x.k !== 'vis' && x.n >= F));
  if (!inp.vis && !usesVis && !(atn3 && F && F > o.max!) && !(!atn3 && F && F > o.hi! && (v.n == null || v.n > o.hi!))) return null;
  // only when the person ticked VIS; otherwise one line that ticks it
  if (!inp.vis) return <p style={{ margin: '12px 0 0' }}><button type="button" className="lnk" onClick={onVis}>¿Se vendió como vivienda social? Mira qué cambia</button></p>;
  const list = (xs: string[]) => <ol className="steps">{xs.map((t, i) => <li key={i}>{t}</li>)}</ol>;
  const hist = <details><summary>Qué pasó con las reglas VIS</summary>{list(V.history)}</details>;
  if (atn3)
    return (
      <div className="card">
        <h3>Vivienda de interés social en {c.d}</h3><p>{V.atn3_warning}</p><h3>Antes de pagar, pide</h3>{list(V.ask)}{hist}
        <p className="soft" style={{ margin: '6px 0 0' }}>{V.src}, art. 1.</p>
      </div>
    );
  const sf = at(D.soil, c.p), risky = sf && R.soil[sf.properties.sz] && R.soil[sf.properties.sz].risk >= 3;
  return (
    <div className="card">
      <h3>Si es vivienda de interés social</h3><p>{v.t}</p>
      {risky ? <p><span className="flag">Suelo {sf!.properties.sz}.</span> La Ord. 2361 no se aplica en zonas declaradas de alto riesgo: pregunta a la municipalidad si este frente lo está.</p> : null}
      {list(V.requirements)}<h3>Antes de pagar, pide</h3>{list(V.ask)}{hist}
      <p className="soft" style={{ margin: '6px 0 0' }}>{V.src}, art. 6.4.</p>
    </div>
  );
}

/** Cars that leave in the busiest hour, the same range as in 3D. */
const peak = (homes: number) => { const [a, b] = carsOf(Math.max(0, homes)); return a === b ? String(b) : `${a} a ${b}`; };
const num = (v: number) => (v >= 100 ? Math.round(v) : fmt(Math.round(v * 10) / 10));
function ImpactCard({ D, R, c, o, F, inp, a }: { D: Dataset; R: Rules; c: Ctx; o: Outcome; F: number | null; inp: Inputs; a: Assessment }) {
  const m = impact(D, R, c, o, F, inp, a), I = R.impact;
  if (!m) return null;
  const tr = (lab: string, k: 'x' | 'p' | 'car' | 'w', unit: string) => (
    <tr><td>{lab}</td><td className="r">{num(m.a[k])}{unit}</td>{m.b ? <><td className="r">{num(m.b[k])}{unit}</td><td className="d"><span className="delta">+{num(m.b[k] - m.a[k])}</span></td></> : null}</tr>
  );
  return (
    <div className="card">
      <h3>Lo que suma este edificio al barrio</h3>
      <p className="soft">Lote de {m.lot} m²{inp.lot ? '' : ' (referencia: escribe el tuyo arriba)'}. Estimado, no un dato del proyecto.{homeShare(c.z) < 1 ? ' En zona comercial contamos la mitad como vivienda.' : ''}</p>
      <div style={{ overflowX: 'auto' }}>
        <table className="imp">
          <tbody>
            <tr><th></th><th className="r">Norma base<br />{m.base} pisos</th>{m.b ? <><th className="r">Anunciado<br />{F} pisos</th><th className="r">Diferencia</th></> : null}</tr>
            {tr('Departamentos', 'x', '')}{tr('Residentes', 'p', '')}{tr('Autos estacionados', 'car', '')}<tr><td>Autos en una hora punta</td><td className="r">{peak(m.a.x)}</td>{m.b ? <><td className="r">{peak(m.b.x)}</td><td className="d"><span className="delta">+{peak(m.b.x - m.a.x)}</span></td></> : null}</tr>{tr('Agua al día', 'w', ' m³')}
          </tbody>
        </table>
      </div>
      <p style={{ margin: '8px 0 0' }}>La zonificación fija cuánta gente y cuántos autos se esperan en cada manzana. Lo que se construye por encima suma carga a la misma calle, a la misma salida de garaje y a la misma red de agua, en una ciudad del desierto.</p>
      {m.soil ? <p style={{ margin: '8px 0 0' }}><b>Suelo: {m.soil.sz}.</b> {m.soil.t}{m.soil.risk >= 2 ? ' ' + R.soil.ask : ''}<span className="src">{R.soil.src}</span></p> : null}
      <details>
        <summary>Cómo lo calculamos</summary><p>{I.src.assume}</p><p>{I.src.people}</p><p>{I.src.water}</p><p>Autos en una hora punta: entre 0.18 (Lima centro, JICA 2012) y 0.38 (Estados Unidos, ITE 221) por departamento.</p>
        {inp.vis ? <p>Si es VIS, la norma pide como mínimo 1 estacionamiento por cada 3 viviendas (Ord. 2361-2021, art. 5.2).</p> : null}
      </details>
    </div>
  );
}

const WHY_INTRO = 'Algunas razones por las que un edificio más alto puede ser legal:';
export function BuyerResult({ D, R, cur, inp, F, example, onFill, onVis }: BuyerProps) {
  const z = zoneLead(D, R, cur, inp), c = z.c, a = assess(D, R, c, inp, F), o = a.o, rt = a.rt, v = a.v;
  const top = Math.max(o.hi!, o.max || 0), DR = R.districts && R.districts[c.d];
  const soft = { margin: '4px 0 0' };
  return (
    <>
      {example ? <p className="soft" style={{ margin: '12px 0 0' }}>Ejemplo para probar: el punto y los 10 pisos los pusimos nosotros; no es un proyecto real.</p> : null}
      <div className={`card verdict ${v.c}`}>
        <Headline a={a} unit="pisos permitidos" inp={inp} extra={z.moved || (z.parts && z.ownFront) ? ' frente a la avenida' : ''} />
        {o.pmax! > o.hi! && inp.park ? <p className="soft" style={soft}>Hasta {o.pmax} con el bono por dar a un parque, según el tamaño del lote.</p> : null}
        {o.colin! > top ? <p className="soft" style={soft}>Hasta {o.colin} si el lote está pegado de costado a una zona que permite más pisos (regla del vecino más alto).</p> : null}
        {o.colinx && o.colinx.n > top ? <p className="soft" style={soft}>Hasta {o.colinx.n} si el lote está pegado de costado a un edificio más alto que ya existe (regla del vecino más alto; dato de OpenStreetMap).</p> : null}
        <ZonesNote z={z} />
        <BuildingConfirm c={c} F={F} via={cur.via} onFill={onFill} />
        <div className="vt">{v.t}</div>
        <p style={{ margin: 0 }}>{v.d}</p>
        {v.why ? (
          <>
            <p style={{ margin: '8px 0 0' }}>{WHY_INTRO}</p>
            <ul className="why">{v.why.map(([h, t]) => <li key={h}><b>{h}:</b> {t}</li>)}</ul>
            <p style={{ margin: '6px 0 0' }}>Para saberlo, pide el número de licencia del edificio y el Certificado de Parámetros del lote (mira la lista de abajo).</p>
          </>
        ) : null}
        <Ladder rt={rt} F={F} />
      </div>
      <VisCard D={D} R={R} c={c} o={o} F={F} rt={rt} inp={inp} onVis={onVis} />
      <ImpactCard D={D} R={R} c={c} o={o} F={F} inp={inp} a={a} />
      <div className="card"><LocationList D={D} R={R} c={c} /></div>
      <div className="card"><h3>Cómo llegamos a esa cifra</h3><Steps o={o} /><OrdinanceTable o={o} /></div>
      <div className="card">
        <h3 id="pedir">Antes de firmar, pide</h3>
        {v.c === 'over' ? <p style={{ margin: '0 0 6px' }}>Si vas a comprar: no pagues nada antes de ver la licencia.</p> : null}
        <ol className="steps">
          <li>El número de licencia de edificación y su modalidad. Si la constructora no lo da, pídelo a la municipalidad por la <Ext href={TRANSP_URL}>Ley de Transparencia (Ley 27806)</Ext>.</li>
          <li>El <Ext href={CERT_URL}>Certificado de Parámetros Urbanísticos y Edificatorios</Ext> del lote: confirma altura y área libre.</li>
          <li>Si el edificio está terminado: conformidad de obra, declaratoria de fábrica e independización inscritas en <Ext href={SUNARP_URL}>SUNARP</Ext>.</li>
          {DR ? <li>{DR.min_flat}</li> : null}
          {inp.vis ? <li>Si se vende como VIS: la declaración jurada VIS del proyecto y que el precio de tu departamento esté dentro del tope VIS vigente (Fondo MiVivienda).</li> : null}
        </ol>
      </div>
    </>
  );
}
export { rangeTxt };
