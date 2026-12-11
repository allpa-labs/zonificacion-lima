import { useApp } from '../../state/store';
import { NeighResult } from './NeighResult';

export function VecinosView() {
  const { D, R, cur } = useApp();
  return (
    <>
      <p>Toca tu casa en el mapa. Te mostramos qué altura permiten las normas en un radio de 250 m, los cambios de zonificación cercanos y la regla que deja crecer a un edificio junto a otro más alto.</p>
      <div id="neigh" aria-live="polite">{D && R && cur ? <NeighResult D={D} R={R} cur={cur} /> : <p className="soft">Elige un punto para empezar.</p>}</div>
    </>
  );
}
