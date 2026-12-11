// Result pieces shared by the Comprar and Mi barrio panels (old headHTML, caveatHTML, tagTxt, zonesHTML,
// locHTML, bldRow, stepsHTML, tableHTML).
import { at } from '../domain/dataset';
import { REF_LOT, rangeTxt, type Assessment, type Ctx, type Lead, type LeadPart, type Outcome } from '../domain/engine';
import { fmt, lineD } from '../domain/geometry';
import type { Dataset, Inputs, Rules } from '../domain/types';
import { Ext } from './Ext';
import { CERT_URL, editURL, osmWayURL, photoURL } from './links';

export const Tag = ({ o }: { o: Outcome }) =>
  o.flag === 'estimate' ? <> <span className="tag">estimado</span></> : o.flag === 'formula' ? <> <span className="tag">fórmula</span></> : null;

export const Caveat = ({ o }: { o: Outcome }) => (
  <p className="note">
    {o.flag === 'estimate' ? <><b>Es un estimado:</b> el plano de alturas de esta parte de San Isidro no está publicado en internet. </> : null}
    Este mapa es informativo: el documento que vale es el <Ext href={CERT_URL}>Certificado de Parámetros</Ext> de la municipalidad.
  </p>
);

/** Headline figure: with no lot area and a lot-dependent height, the 300 m² figure the map paints (no bonus). */
export function Headline({ a, unit, inp, extra = '' }: { a: Assessment; unit: string; inp?: Partial<Inputs>; extra?: string }) {
  const o = a.o, r = a.ref;
  if (o.lo == null) return null;
  const why = inp && inp.park ? 'por dar a un parque' : 'por estar frente a una avenida ancha';
  if (r && r.lo != null)
    return (
      <>
        <div className="big">{r.lo} <small>pisos en un lote de {REF_LOT} m²{extra}<Tag o={o} /></small></div>
        <Caveat o={o} />
        {r.hi! > r.lo ? <p className="soft" style={{ margin: '4px 0 0' }}>Hasta {r.hi} con el bono {why}.</p> : null}
        <p className="soft" style={{ margin: '4px 0 0' }}>Según el tamaño del lote: de {o.lo} a {o.hi}.</p>
      </>
    );
  return (
    <>
      <div className="big">{rangeTxt(o)} <small>{unit}{extra}<Tag o={o} /></small></div>
      <Caveat o={o} />
    </>
  );
}

const frontName = (x: LeadPart) => (x.c.road && x.c.road.n) || x.c.street || 'la avenida';
const COUNT = ['', '', 'dos', 'tres', 'cuatro'];
/** Note for a building that sits on more than one zone. */
export function ZonesNote({ z }: { z: Lead }) {
  if (!z.parts) return null;
  const N = COUNT[z.parts.length] || String(z.parts.length), F = z.front;
  const line = (x: LeadPart) =>
    `${x.front ? `Frente a ${frontName(x)}` : x.c.street && (!F || x.c.street !== frontName(F)) ? `Parte hacia ${x.c.street}` : 'Otra parte del edificio'}: ${rangeTxt(x.o)} pisos${x.o.flag === 'estimate' ? ' (estimado)' : x.o.flag === 'plan' ? ' (según el plano de alturas)' : ''}.`;
  const head = F && (z.moved || z.ownFront)
    ? `Arriba ves la altura del frente a ${frontName(F)}: normalmente es la que se aplica a un edificio que da a la avenida. El Certificado de Parámetros de tu lote lo confirma.`
    : 'Arriba ves la altura del punto que tocaste. El Certificado de Parámetros de tu lote dice cuál se aplica.';
  return (
    <div className="zones">
      <b>Este edificio está sobre {N} zonas con alturas distintas.</b> {head}
      <ul>{z.parts.map((x, i) => <li key={i}>{line(x)}</li>)}</ul>
    </div>
  );
}

function BldRow({ c }: { c: Ctx }) {
  const b = c.bld;
  if (!b) return null;
  return b.lv ? (
    <><dt>Edificio</dt><dd>{b.lv} pisos según <Ext href={osmWayURL(b.id)}>OpenStreetMap</Ext> (sin verificar)</dd></>
  ) : (
    <><dt>Edificio</dt><dd>Sin pisos en OpenStreetMap. ¿Sabes cuántos tiene? <Ext href={editURL(b.id, b.mp)}>Agrégalo</Ext>{b.mp ? <> · <Ext href={photoURL(b.mp, b.mx)}>Ver foto de la calle</Ext></> : null}</dd></>
  );
}

/** District, street, zone, rulebook... of the selected point. */
export function LocationList({ D, R, c }: { D: Dataset; R: Rules; c: Ctx }) {
  const B = R.rulebooks[c.rb!], o = c.zf && c.zf.properties.o, DR = R.districts && R.districts[c.d];
  const sf = D.soil && at(D.soil, c.p), soil = sf && /^Zona/.test(sf.properties.sz) ? sf.properties.sz : null;
  const wd = D.whatif && (c.d === 'San Isidro' || c.d === 'Magdalena del Mar') ? lineD(c.p, D.whatif.line) : Infinity;
  return (
    <>
      <dl className="loc">
        <dt>Distrito</dt><dd>{c.d || '—'}</dd>
        <dt>Calle</dt><dd>{c.street || '—'}</dd>
        <dt>Zona</dt><dd><span className="code">{c.z || '—'}</span> {R.zone_names[c.z!] || ''}</dd>
        <dt>Norma</dt><dd>{B ? B.name : '—'}</dd>
        {DR ? <><dt>Distrital</dt><dd>{DR.sources.local.split(' (')[0]}</dd></> : null}
        {c.plan != null ? <><dt>Plano</dt><dd>{c.plan}{/^\d+$/.test(c.plan) ? ' pisos' : ''}</dd></> : null}
        {c.w ? <><dt>Vía</dt><dd>{c.road!.n}, {fmt(c.w)} m</dd></> : null}
        {o ? <><dt>Cambio</dt><dd>{o}</dd></> : null}
        <BldRow c={c} />
        {soil ? <><dt>Suelo</dt><dd>{soil} (CISMID)</dd></> : null}
      </dl>
      {wd < 150 ? (
        <p className="soft" style={{ margin: '8px 0 0' }}>
          <span className="flag">Límite en discusión.</span> Estás a {Math.round(wd)} m de la línea San Isidro–Magdalena, que no está fijada por ley. Confirma el distrito en el certificado de parámetros y en el catastro. Detalle en la pestaña Límites.
        </p>
      ) : null}
    </>
  );
}

export const Steps = ({ o }: { o: Outcome }) => (
  <ol className="steps">{o.steps.map((s, i) => <li key={i}>{s.t}{s.s ? <span className="src">{s.s}</span> : null}</li>)}</ol>
);

export function OrdinanceTable({ o }: { o: Outcome }) {
  const T = o.table;
  if (!T) return null;
  return (
    <details>
      <summary>Cuadro de la ordenanza</summary>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <thead><tr><th>Uso</th><th className="r">Lote</th><th className="r">Frente</th><th className="r">Pisos</th><th className="r">Libre</th></tr></thead>
          <tbody>
            {T.rows.map((r: any, i: number) => (
              <tr key={i} className={r === T.hit ? 'hit' : ''}>
                <td>{r.use}</td><td className="r">{r.lot} m²</td><td className="r">{r.front} m</td>
                <td className="r">{r.floors === 'formula' ? '1.5(a+r)' : r.floors}{r.bonus ? ` · ${r.bonus.floors}*` : ''}</td><td className="r">{r.open}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="soft">* frente a parques o avenidas de más de 20 m.</p>
    </details>
  );
}
