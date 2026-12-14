// After a result changes: on desktop the floating panel scrolls to the card; on phones the bottom sheet rises to
// half height and scrolls to it.
import { create } from 'zustand';
import { useApp } from '../state/store';

/** A short hint floating over the map (phones), e.g. "Toca tu lote" after a street search. */
export const useToast = create<{ msg: string | null }>(() => ({ msg: null }));

export const phone = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width:860px)').matches;

/** Bring the map back into view (phones: lower the sheet). */
export function showMap() { if (phone()) useApp.getState().setDetent('peek'); }
export const hideSheet = () => useToast.setState({ msg: null });

export function feedback(el: HTMLElement | null, fromList = false) {
  if (!el) return;
  if (phone()) {
    const st = useApp.getState();
    if (fromList) st.setDetent('peek');
    else if (st.detent === 'peek') st.setDetent('half');
    // the place card at the top of the sheet already sums up the result
    document.querySelector('aside')?.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  // desktop: the place card at the top of the panel sums up the result, so keep it in view
  const aside = document.querySelector('aside');
  if (aside?.hasAttribute('data-place')) { aside.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
export function sheetMsg(msg: string) { if (phone()) useToast.setState({ msg }); }
