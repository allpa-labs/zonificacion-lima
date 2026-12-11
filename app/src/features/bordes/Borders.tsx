// Límites tab: border points, tripoints, avenues where the height changes, and the San Isidro–Magdalena dispute
// (old binfo, triHTML, dispHTML and the boot-time KPIs and lists).
import { Fragment, type ReactNode } from 'react';
import type { Dataset, Rules } from '../../domain/types';

const SN = (n: string) => n.replace(' del Mar', '');

export function borderKpis(D: Dataset): [string, string, string] {
  const P = D.boundary.features, pc = (n: number) => Math.round((100 * n) / P.length) + '%';
  return [
    pc(P.filter((f) => f.properties.zone_differs).length),
    pc(P.filter((f) => f.properties.rulebook_differs).length),
    pc(P.filter((f) => f.properties.t_a != null && f.properties.t_b != null && Math.abs(f.properties.t_a - f.properties.t_b) >= 2).length),
  ];
}

export function BorderPoint({ p, R }: { p: Record<string, any>; R: Rules }) {
  return (
    <div className="card">
      <h3>{p.street}</h3>
      <p className="soft">{p.pair}{p.width_m ? ` · sección vial ${p.width_m} m` : ''}</p>
      <div className="side">
        {(['a', 'b'] as const).map((s) => {
          const rb = R.rulebooks[p['rb_' + s]];
          return (
            <div key={s}>
              <span className="soft">{p[s]}</span>
              <div className="big" style={{ fontSize: 32 }}>{p['t_' + s] != null ? p['t_' + s] : '—'} <small>pisos</small></div>
              <span className="code">{p['zone_' + s]}</span> <span className="soft">{rb ? rb.name : ''}</span>
            </div>
          );
        })}
      </div>
      <p style={{ margin: '8px 0 0' }}>{p.zone_differs ? <><span className="flag">Zona distinta a cada lado.</span> </> : null}{p.rulebook_differs ? 'Cada lado se rige por otra ordenanza.' : 'Misma norma a ambos lados.'}</p>
      <p className="soft" style={{ margin: 0 }}>Pisos en un lote de referencia de 300 m², sin bonos.</p>
    </div>
  );
}

export function Tripoint({ t }: { t: any }) {
  const ns: string[] = t.trio, P = t.per, nb = new Set(ns.map((n) => P[n].rulebook)).size;
  const row = (lab: string, f: (p: any, n: string) => ReactNode) => <tr><th>{lab}</th>{ns.map((n) => <td key={n}>{f(P[n], n)}</td>)}</tr>;
  const items: ReactNode[] = [];
  for (const c of t.conflicts) items.push(<><b>{c.street || 'Calle sin nombre'}</b>: {c.a} ({c.za}, hasta {c.ta} pisos) frente a {c.b} ({c.zb}, hasta {c.tb}). <span className="flag">{c.gap} pisos de diferencia.</span></>);
  for (const s of t.same_code) items.push(<>La etiqueta <span className="code">{s.code}</span> no significa lo mismo: {Object.entries(s.by).map(([k, v]) => `${SN(k)} hasta ${v}`).join(', ')} pisos.</>);
  for (const a of t.avenues) {
    const miss = Object.keys(a.by).filter((n) => P[n].setback == null);
    items.push(`${a.road} (${a.w} m): con 1.5(a+r) da ${Object.entries(a.by).map(([k, v]) => `${v} pisos en ${SN(k)}`).join(', ')}. Cambia el retiro r que suma cada distrito${miss.length ? `; de ${miss.map(SN).join(' y ')} no tenemos su retiro y usamos r = 0, un mínimo` : ''}.`);
  }
  if (t.rbdiff) items.push(`${t.rbdiff} de ${t.n_pairs} pares de lotes que se miran se rigen por normas distintas.`);
  if (ns.includes('Jesús María') && ns.some((n) => n !== 'Jesús María' && P[n].rb !== 'OTHER')) items.push('En Jesús María la colindancia usa la zonificación del lote vecino. La Ord. 586-MDJM no dice si cuenta un vecino de otro distrito; aquí solo contamos vecinos de Jesús María.');
  if (ns.includes('San Isidro') && ns.includes('Magdalena del Mar')) items.push('El límite San Isidro–Magdalena sigue en discusión: mira la sección de abajo.');
  const unc = ns.filter((n) => P[n].rb === 'OTHER');
  if (unc.length) items.push(`${unc.join(' y ')}: sin codificar, sin alturas.`);
  return (
    <div className="card">
      <h3>{ns.join(' · ')}</h3>
      <p className="soft">{nb} normas distintas en 250 m · {t.n_pairs} pares de lotes que se miran entre distritos</p>
      <div style={{ overflowX: 'auto' }}>
        <table>
          <tbody>
            <tr><th></th>{ns.map((n) => <th key={n}>{SN(n)}</th>)}</tr>
            {row('Norma', (p) => p.rulebook)}
            {row('Zonas', (p) => {
              const zs = Object.entries(p.zones).slice(0, 3);
              return zs.length ? zs.map(([k, v], i) => <Fragment key={k}>{i ? <br /> : null}<span className="code">{k}</span> {String(v)}%</Fragment>) : '—';
            })}
            {row('Pisos, lote 300 m²', (p) => (p.tb[0] == null ? '—' : `${p.tb[0] === p.tb[1] ? p.tb[0] : p.tb[0] + '–' + p.tb[1]}${p.tm > p.tb[1] ? ` (máx. ${p.tm})` : ''}`))}
            {row('Retiro en avenida', (p) => (p.setback != null ? p.setback + ' m' : p.rb === 'OTHER' ? '—' : 'sin dato'))}
            {row('Colindancia', (p) => p.neighbour)}
            {row('Lote chico', (p) => p.tolerance)}
          </tbody>
        </table>
      </div>
      <h3 style={{ marginTop: 12 }}>Dónde chocan</h3>
      {items.length ? <ol className="steps">{items.map((x, i) => <li key={i}>{x}</li>)}</ol> : <p className="soft">Sin choques con datos a ambos lados.</p>}
    </div>
  );
}

export function Dispute({ D, onShow }: { D: Dataset; onShow?: () => void }) {
  const w = D.whatif;
  return (
    <>
      <p>Casi todos los límites entre distritos de Lima son referenciales: la capa de distritos del IMP los marca así. En 2015, un informe del IMP citado por El Comercio decía que solo 4 de los 43 distritos tenían límites definidos (Breña, Jesús María, Los Olivos y San Borja).</p>
      <p>San Isidro y Magdalena se disputaban 42 manzanas. En 2015 el IMP propuso un límite (33 manzanas para San Isidro, 9 para Magdalena) por Clement X, Bilbao, Rocca de Vergallo, Alberto del Campo, Monteagudo, Pezet, Juan de Aliaga, Del Ejército y el malecón Bernales. Magdalena anunció que lo rechazaría; reclamaba el área hasta la avenida Salaverry. La capa que usa este mapa sigue la línea propuesta. No encontramos una ley que la haya aprobado; el saneamiento de límites se hace hoy con la Ley 31463.</p>
      <p><b>Si un lote pasara al otro distrito.</b> A menos de 300 m de la línea hay {w.comparable} zonas con altura calculable; <span className="flag">{w.changed} cambian</span> con las reglas del otro lado (lote de 300 m², sin colindancia):</p>
      <table>
        <tbody>
          <tr><th>Hoy en</th><th>Zona</th><th>Zonas</th><th>Pisos hoy</th><th>Con el otro distrito</th></tr>
          {w.by_code.map((r: any, i: number) => <tr key={i}><td>{SN(r.d)}</td><td><span className="code">{r.z}</span></td><td>{r.n}</td><td>{r.now}</td><td><b>{r.other}</b></td></tr>)}
        </tbody>
      </table>
      <p className="soft" style={{ marginTop: 8 }}>La altura del Plano de Alturas es la misma a ambos lados. Cambian las reglas que la ajustan: en San Isidro un lote menor al 90% del mínimo baja un escalón (RIN, art. 5.2); en Magdalena el comercio zonal con vivienda puede llegar a 10 pisos (Ord. 950-MML) y el lote tiene 10% de tolerancia (Ord. 020-MDMM). También cambian quién da la licencia, los arbitrios, las áreas mínimas de departamento y el horario de obras.</p>
      <button className="pri" id="disp-go" onClick={onShow}>Ver la línea en el mapa</button>
    </>
  );
}

/** Avenues where the height changes from one side to the other, most km affected first. */
export const sortedConflicts = (D: Dataset) => D.conflicts.filter((s) => s.gap2 > 0).sort((a, b) => b.gap2 * b.km - a.gap2 * a.km);
export function ConflictList({ D, onPick }: { D: Dataset; onPick?: (s: any) => void }) {
  return (
    <>
      {sortedConflicts(D).map((s, i) => (
        <li key={i} className="b"><button onClick={() => onPick?.(s)}><span className="n">{s.street}</span><span className="pc">{s.gap2}%</span><span className="s">{s.pair} · {s.km} km · {s.heights}</span></button></li>
      ))}
    </>
  );
}

export function TripointList({ D, onPick }: { D: Dataset; onPick?: (i: number) => void }) {
  const TR = D.tripoints.map((t, i) => ({ t, i })).sort((a, b) => b.t.study - a.t.study || (b.t.maxgap || 0) - (a.t.maxgap || 0) || b.t.coded - a.t.coded);
  return (
    <>
      {TR.map(({ t, i }) => (
        <li key={i} className="b">
          <button onClick={() => onPick?.(i)}>
            <span className="n">{t.trio.join(' · ')}</span><span className="pc">{t.maxgap >= 2 ? t.maxgap + ' pisos' : '—'}</span>
            <span className="s">{new Set(t.trio.map((n: string) => t.per[n].rulebook)).size} normas · {t.gap2} pares con 2 pisos o más{t.avenues.length ? ' · 1.5(a+r) distinto en la misma avenida' : ''}{t.coded < 3 ? ' · un distrito sin codificar' : ''}</span>
          </button>
        </li>
      ))}
    </>
  );
}
