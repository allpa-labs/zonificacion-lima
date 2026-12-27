// The Mi barrio result (old renderNeigh + osmHTML): heights allowed around a point, the neighbour rule,
// tall mapped buildings, zoning changes and nearby district limits.
import { Fragment } from 'react';
import { at, osmNear, ringD } from '../../domain/dataset';
import { assess, REF_LOT, zoneLead, type Ctx, type Outcome } from '../../domain/engine';
import { cen, dist, inPoly } from '../../domain/geometry';
import type { Dataset, Rules } from '../../domain/types';
import { Ext } from '../../ui/Ext';
import { osmWayURL } from '../../ui/links';
import { FORMULA_COLOR, HB, NO_DATA_COLOR } from '../../ui/palette';
import { Headline, LocationList, ZonesNote } from '../../ui/results';

const RAD = 250;

/** "RDA → CZ" in everyday words: "de residencial de densidad alta a comercio zonal". */
export function changeText(R: Rules, t: string) {
  const m = /^(.+?) → (.+)$/.exec(t || '');
  const nm = (k: string) => (R.zone_names[k] ? R.zone_names[k].charAt(0).toLowerCase() + R.zone_names[k].slice(1) : null);
  return m && nm(m[1]) && nm(m[2]) ? `de ${nm(m[1])} a ${nm(m[2])}` : t;
}

function TallNearby({ D, c, o }: { D: Dataset; c: Ctx; o: Outcome }) {
  if (!D.osm) return null;
  const nb = osmNear(D, c.p, 250).filter((x) => x.lv >= (o.hi || 0) + 1).slice(0, 6), cov = D.osm_cov && D.osm_cov[c.d];
  const ex = c.rb === 'SI' || c.d === 'Magdalena del Mar';
  return (
    <div className="card">
      <h3>Edificios altos mapeados cerca</h3>
      {nb.length ? (
        <ul className="list">{nb.map((x, i) => <li key={i}><b>{x.lv} pisos</b> · a {Math.round(x.d)} m · <Ext href={osmWayURL(x.f.properties.id)}>ver en OSM</Ext></li>)}</ul>
      ) : <p className="soft">OpenStreetMap no registra edificios más altos que tu norma a menos de 250 m.</p>}
      {c.d === 'Jesús María' ? <p style={{ margin: '8px 0 0' }}>En Jesús María la colindancia compara la zonificación de los lotes, no los edificios existentes: estos no suben la altura de tu vecino.</p> : null}
      {ex && nb.length ? <p style={{ margin: '8px 0 0' }}>{'En ' + c.d + ' un edificio nuevo junto a uno existente más alto puede subir hasta el promedio de las dos alturas. Estos edificios podrían servir de apoyo a obras vecinas.'}</p> : null}
      <p className="soft" style={{ margin: '8px 0 0' }}>OpenStreetMap es un mapa colaborativo: aquí solo {cov != null ? `${cov}%` : 'una parte'} de los edificios tiene el número de pisos, y no está verificado. Que no aparezca un edificio no significa que no exista. Datos © OpenStreetMap (ODbL).</p>
    </div>
  );
}

export function NeighResult({ D, R, cur }: { D: Dataset; R: Rules; cur: Ctx }) {
  const z = zoneLead(D, R, cur, { res: true }), c = z.c, a = assess(D, R, c, { res: true }, null), o = a.o;
  const near = D.zoning.features.filter((f) => dist(cen(f), c.p) <= RAD);
  // highest figure painted on the map within RAD (300 m² lot, no bonus), and the most any lot there can reach
  const within = (fc: { features: any[] }) => {
    const dd = RAD / 90000;
    return fc.features.filter((f) => f.properties.tb != null && !(c.p[0] < f._b[0] - dd || c.p[0] > f._b[2] + dd || c.p[1] < f._b[1] - dd || c.p[1] > f._b[3] + dd))
      .map((f) => ({ f, d: ringD(c.p, f) })).filter((x) => x.d <= RAD);
  };
  const nz = within(D.zoning), painted = [...nz, ...within(D.plan)].sort((x, y) => y.f.properties.tb - x.f.properties.tb || x.d - y.d), top = painted[0];
  const topZ = top && (top.f.properties.z || (at(D.zoning, cen(top.f)) || { properties: {} as any }).properties.z), tmTop = Math.max(0, ...nz.map((x) => x.f.properties.tm || 0));
  const buck = HB.map((b) => ({ b, n: 0 }));
  let nf = 0, nn = 0;
  for (const f of near) { const t = f.properties.tb; if (t != null) buck.find((x) => t <= x.b[0])!.n++; else if (f.properties.tf === 'formula') nf++; else nn++; }
  const tot = near.length || 1;
  // one row per ordinance and change: the IMP layer has one polygon per block, so the same change repeats
  const seen = new Set<string>();
  const ch = D.changes.features.map((f) => ({ f, d: inPoly(c.p, f.geometry) ? 0 : dist(cen(f), c.p) })).filter((x) => x.d <= 600).sort((a, b) => a.d - b.d)
    .filter((x) => { const p = x.f.properties, k = [p.ord, p.yr, p.txt].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  const bp = D.boundary.features.map((f) => ({ f, d: dist(f.geometry.coordinates, c.p) })).sort((a, b) => a.d - b.d)[0];
  const nr: string[] = R.neighbour_rule[c.d === 'Jesús María' ? 'JM' : c.d === 'Magdalena del Mar' ? 'MAG' : c.rb!] || R.neighbour_rule.ATN2, DRn = R.districts && R.districts[c.d];
  const bar = (lab: string, n: number, col: string) => (
    <><span>{lab}</span><div className="bar" style={{ width: `${Math.max(2, (100 * n) / tot)}%`, background: col }}></div><span className="r">{n}</span></>
  );
  const q = bp && bp.f.properties;
  const sum = top ? `Lo más alto a menos de ${RAD} m: ${top.f.properties.tb} pisos` : 'Sin alturas calculables alrededor.';
  return (
    <>
      <div className="card verdict">
        <Headline a={a} unit="pisos en tu punto" inp={{ res: true }} extra={z.moved || (z.parts && z.ownFront) ? ' frente a la avenida' : ''} />
        <p style={{ margin: '6px 0 0' }} data-sum={sum}>
          {top ? <>Lo más alto que permiten las normas a menos de {RAD} m: <b>{top.f.properties.tb} pisos</b> en un lote de {REF_LOT} m² ({topZ ? `zona ${topZ}, ` : ''}{top.d ? `a ${Math.round(top.d)} m` : 'aquí'}).{tmTop > top.f.properties.tb ? ` En un lote grande o con bono, hasta ${tmTop}.` : ''}</> : 'Sin alturas calculables alrededor.'}
        </p>
        <ZonesNote z={z} />
      </div>
      <div className="card"><LocationList D={D} R={R} c={c} /></div>
      <div className="card">
        <h3>Alturas permitidas alrededor</h3><p className="soft">Zonas a menos de {RAD} m, por pisos en un lote de 300 m² sin bonos.</p>
        <div className="bars">{buck.map((x) => <Fragment key={x.b[2]}>{bar(x.b[2], x.n, x.b[1])}</Fragment>)}{bar('1.5(a+r)', nf, FORMULA_COLOR)}{bar('Sin dato', nn, NO_DATA_COLOR)}</div>
      </div>
      <div className="card">
        <h3>Si construyen al lado: {R.neighbour_rule.title.toLowerCase()}</h3>
        <ol className="steps">{nr.map((t, i) => <li key={i}>{t}</li>)}</ol>
        <p className="soft" style={{ marginTop: 6 }}>
          {c.d === 'Jesús María' ? (o.colin ? `Tu zona podría llegar a ${o.colin} pisos por colindancia con la zona vecina más alta.` : 'Aquí no vemos una zona vecina más alta que active la colindancia.') : 'Un edificio nuevo puede superar la altura de la norma si se apoya en uno más alto ya construido.'}
        </p>
      </div>
      {DRn && DRn.hours ? <div className="card"><h3>Horario de obras</h3><p style={{ margin: 0 }}>{DRn.hours}</p></div> : null}
      <TallNearby D={D} c={c} o={o} />
      <div className="card">
        <h3>Cambios de zonificación a menos de 600 m</h3>
        {ch.length ? (
          <ul className="list">
            {ch.slice(0, 8).map((x, i) => {
              const p = x.f.properties;
              return <li key={i}><b>{p.ord}</b> ({p.yr}) · {changeText(R, p.txt)} · {x.d ? `a ${Math.round(x.d)} m` : 'aquí'}{p.url ? <> · <Ext href={p.url}>ordenanza</Ext></> : null}</li>;
            })}
          </ul>
        ) : <p className="soft">Ninguno registrado en las capas del IMP.</p>}
      </div>
      {q && bp.d < 300 ? (
        <div className="card">
          <h3>Estás a {Math.round(bp.d)} m de un límite distrital</h3>
          <p style={{ margin: 0 }}>{q.street}: {q.a} ({q.zone_a}{q.t_a != null ? `, ${q.t_a} pisos` : ''}) frente a {q.b} ({q.zone_b}{q.t_b != null ? `, ${q.t_b} pisos` : ''}). Lo que se construya en la otra vereda lo autoriza otra municipalidad.</p>
        </div>
      ) : null}
      <div className="card">
        <h3>Qué puedes hacer</h3>
        <ol className="steps">
          <li>Pide a la municipalidad la licencia de la obra vecina y su certificado de parámetros (Ley 27806).</li>
          <li>Si la obra no muestra licencia o pasa la altura, presenta una denuncia ante fiscalización de la municipalidad.</li>
          <li>Los cambios de zonificación los aprueba la MML por ordenanza: revisa la lista de arriba y las consultas del IMP.</li>
        </ol>
      </div>
    </>
  );
}
