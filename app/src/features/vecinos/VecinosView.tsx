import { useApp } from '../../state/store';
import { NeighResult } from './NeighResult';

export function VecinosView() {
  const { D, R, cur } = useApp();
  return (
    <>
      <p className="intro">Toca tu casa en el mapa para ver qué altura permiten las normas a 250 m a la redonda y qué cambió cerca.</p>
      <div id="neigh" aria-live="polite">{D && R && cur ? <NeighResult D={D} R={R} cur={cur} /> : <div className="empty"><b>Elige un lugar</b>Busca una calle en Comprar o toca el mapa.</div>}</div>
      <p className="more"><a href="./cambios.html">Todos los cambios de zonificación, en 3D</a></p>
    </>
  );
}
