// After a result changes: on phones a short summary sits at the bottom with “Ver detalle”; on desktop the panel
// scrolls to the card. Reads the rendered card, like the old page did.
import { create } from 'zustand';

export const phone = () => typeof matchMedia !== 'undefined' && matchMedia('(max-width:860px)').matches;

export interface SheetState { open: boolean; num: string; small: string; text: string; bld: string; msg: string | null; target: HTMLElement | null }
const CLOSED: SheetState = { open: false, num: '', small: '', text: '', bld: '', msg: null, target: null };
export const useSheet = create<SheetState>(() => CLOSED);
export const hideSheet = () => useSheet.setState(CLOSED);

let autoScroll = 0;
export const lastAutoScroll = () => autoScroll;
export function showMap() {
  const m = document.getElementById('map');
  if (phone() && m && m.getBoundingClientRect().top < 0) { autoScroll = Date.now(); m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
}

export function feedback(el: HTMLElement | null, fromList = false) {
  if (!el) return;
  if (!phone()) { el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  if (fromList) showMap();
  const bigs = [...el.querySelectorAll('.big')].slice(0, 2), ds = el.querySelector<HTMLElement>('[data-sum]');
  const t = ds ? ds.dataset.sum! : (el.querySelector('.vt') || el.querySelector('h3'))?.textContent?.trim() || '';
  const num = bigs.map((b) => (b.firstChild?.textContent || '').trim()).join(' / '), sm0 = bigs[0] && bigs[0].querySelector('small');
  const bq = el.querySelector<HTMLElement>('[data-bldsum]');
  useSheet.setState({ open: true, num, small: sm0 ? (sm0.textContent || '').replace(/\s+/g, ' ').trim() : '', text: t, bld: bq ? bq.dataset.bldsum! : '', msg: null, target: el });
}
/** A plain message in the sheet (phones only), e.g. after a street search. */
export function sheetMsg(msg: string) {
  if (!phone()) return;
  useSheet.setState({ ...CLOSED, open: true, msg });
}
