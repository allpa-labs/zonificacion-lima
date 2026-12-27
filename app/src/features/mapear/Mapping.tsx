import { Fragment } from 'react';
// Mapping progress, priority streets and possible new buildings (old mapPanel).
import type { Dataset } from '../../domain/types';

const districts = (D: Dataset) => Object.entries(D.mapping.districts) as [string, any][];
export function mappingPercent(D: Dataset) {
  let T = 0, G = 0;
  for (const [, v] of districts(D)) { T += v.total; G += v.tagged; }
  return Math.round((100 * G) / T) + '%';
}
export const mappingDate = (D: Dataset) =>
  `Datos de OpenStreetMap al ${D.mapping.snapshot.split('-').reverse().join('/')}. Lo que agregues aparecerá aquí cuando actualicemos los datos.`;

export function MappingProgress({ D }: { D: Dataset }) {
  const M = D.mapping, ds = districts(D);
  return (
    <>
      <div className="bars">
        {ds.map(([n, v]) => (
          <Fragment key={n}>
            <span>{n}</span><div className="bar" style={{ width: `${Math.max(2, (100 * v.tagged) / v.total)}%`, background: 'var(--text)' }}></div><span className="r">{v.tagged} de {v.total}</span>
          </Fragment>
        ))}
      </div>
      <p style={{ margin: '8px 0 0' }}>
        Faltan <b>{ds.reduce((a, [, v]) => a + v.p1, 0)}</b> edificios de prioridad alta y {ds.reduce((a, [, v]) => a + v.p2, 0)} de prioridad media.
        {M.fotos ? ` ${M.fotos.p1} de los ${M.fotos.p1_total} de prioridad alta tienen foto de la calle: puedes contarlos desde tu casa.` : ''}
      </p>
    </>
  );
}

export function StreetsToMap({ D, onPick }: { D: Dataset; onPick?: (s: any) => void }) {
  return (
    <>
      {D.mapping.streets.map((s: any, i: number) => (
        <li key={i} className="b">
          <button onClick={() => onPick?.(s)}><span className="n">{s.n}</span><span className="pc">{s.p1}</span><span className="s">{s.d}: {s.p1} de prioridad alta y {s.p2} de prioridad media</span></button>
        </li>
      ))}
    </>
  );
}

export function NewBuildings({ D, onPick }: { D: Dataset; onPick?: (n: any) => void }) {
  const N: any[] = D.mapping.nuevos || [];
  return (
    <>
      {N.map((n, i) => (
        <li key={i} className="b">
          <button onClick={() => onPick?.(n)}>
            <span className="n"><span style={{ color: 'var(--alert)' }}>{n.t === 'sombra' ? '●' : '○'}</span> {n.t === 'sombra' ? 'Posible torre nueva' : 'Cambio grande'}</span>
            <span className="pc">{n.pisos ? n.pisos + ' pisos' : '—'}</span>
            <span className="s">{n.n ? n.n + ', ' : ''}{n.d}: {n.pisos ? 'ya tiene pisos en OpenStreetMap' : 'falta contar sus pisos'}</span>
          </button>
        </li>
      ))}
    </>
  );
}
