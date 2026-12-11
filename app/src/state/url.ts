// Share links: #comprar|#vecinos|#bordes|#mapear and ?p=lon,lat&f=&lot=&w=&vis=1&park=1
import type { LngLat } from '../domain/types';

export type View = 'comprar' | 'vecinos' | 'bordes' | 'mapear';
export const VIEWS: View[] = ['comprar', 'vecinos', 'bordes', 'mapear'];

export const parseHash = (h: string): View => {
  const v = h.replace(/^#/, '') as View;
  return VIEWS.includes(v) ? v : 'comprar';
};

export interface SharedQuery { p: LngLat | null; f: string | null; lot: string | null; w: string | null; vis: boolean; park: boolean }
export function parseQuery(search: string): SharedQuery {
  const Q = new URLSearchParams(search), qp = (Q.get('p') || '').split(',').map(Number);
  return {
    p: qp.length === 2 && qp.every(Number.isFinite) ? [qp[0], qp[1]] : null,
    f: Q.get('f'), lot: Q.get('lot'), w: Q.get('w'), vis: Q.get('vis') === '1', park: Q.get('park') === '1',
  };
}
