import { circle, dist } from '../../domain/geometry';
import type { LngLat } from '../../domain/types';
import { mapRef } from '../../map/mapRef';
import { useApp } from '../../state/store';
import { feedback, showMap } from '../../ui/feedback';
import { BorderPoint, borderKpis, ConflictList, Dispute, Tripoint, TripointList } from './Borders';

const binfo = () => document.getElementById('binfo');

/** Ring and zoom on a three-district corner, and its card. */
export function showTri(i: number, fromList = false) {
  const { D, setBorder } = useApp.getState(), map = mapRef.current;
  if (!D || !map) return;
  const t = D.tripoints[i];
  (map.getSource('tri-ring') as any)?.setData(circle([t.lon, t.lat], t.r));
  map.flyTo({ center: [t.lon, t.lat], zoom: 15.6 });
  setBorder({ kind: 'tri', i });
  setTimeout(() => feedback(binfo(), fromList));
}

export function BordesView() {
  const { D, R, border, setBorder } = useApp();
  const k = D ? borderKpis(D) : ['—', '—', '—'];
  const pickConflict = (s: any) => {
    if (!D) return;
    mapRef.current?.flyTo({ center: [s.lon, s.lat], zoom: 16 });
    const pts = D.boundary.features.filter((f) => f.properties.street === s.street && f.properties.t_a != null && f.properties.t_b != null && dist(f.geometry.coordinates as LngLat, [s.lon, s.lat]) < 1500);
    pts.sort((a, b) => Math.abs(b.properties.t_a - b.properties.t_b) - Math.abs(a.properties.t_a - a.properties.t_b));
    if (pts[0]) { setBorder({ kind: 'point', p: pts[0].properties }); setTimeout(() => feedback(binfo(), true)); } else showMap();
  };
  const showLine = () => {
    const c = (D!.whatif.line.coordinates as any).flat(Infinity) as number[], xs = c.filter((_, i) => i % 2 === 0), ys = c.filter((_, i) => i % 2);
    mapRef.current?.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 60 });
  };
  return (
    <>
      <p>En muchas avenidas límite, cada vereda se rige por otra ordenanza. Toca un punto del borde para comparar ambos lados, o un círculo blanco para ver una esquina de tres distritos.</p>
      <div className="kpis">
        <div className="kpi m"><b id="k1">{k[0]}</b><span>de los puntos del borde cambian de zona</span></div>
        <div className="kpi"><b id="k2">{k[1]}</b><span>se rigen por otra ordenanza</span></div>
        <div className="kpi m"><b id="k3">{k[2]}</b><span>difieren en 2 pisos o más (lote de 300 m²)</span></div>
      </div>
      <div id="binfo" aria-live="polite">
        {D && R && border ? (border.kind === 'tri' ? <Tripoint t={D.tripoints[border.i]} /> : <BorderPoint p={border.p} R={R} />) : null}
      </div>
      <h2>Avenidas donde la altura cambia de vereda a vereda</h2>
      <p className="soft">% del tramo con una diferencia de 2 pisos o más en un lote de referencia de 300 m², ordenado por km afectados.</p>
      <ul className="list" id="conf">{D ? <ConflictList D={D} onPick={pickConflict} /> : null}</ul>
      <h2>Esquinas de tres distritos</h2>
      <p className="soft">Puntos donde se tocan tres distritos. Comparamos las tres normas en 250 m a la redonda y marcamos dónde chocan. La cifra es la mayor diferencia de pisos entre lotes que se miran.</p>
      <ul className="list" id="tri">{D ? <TripointList D={D} onPick={(i) => showTri(i, true)} /> : null}</ul>
      <h2>Un límite en discusión: San Isidro–Magdalena</h2>
      <div className="card" id="disp">{D ? <Dispute D={D} onShow={showLine} /> : null}</div>
    </>
  );
}
