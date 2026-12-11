// App state shared by the map and the panels.
import { create } from 'zustand';
import { bldZones, context, type Ctx } from '../domain/engine';
import type { Addresses, Dataset, FC, Inputs, LngLat, OsmProps, PolyGeometry, Rules } from '../domain/types';
import { parseHash, type View } from './url';

/** The Comprar form, as typed. */
export interface Form { fl: string; lot: string; w: string; park: boolean; vis: boolean }
export const formInputs = (f: Form): Inputs => ({ lot: +f.lot || null, park: f.park, w: +f.w || null, res: true, vis: f.vis });
export const formFloors = (f: Form): number | null => +f.fl || null;

/** What the Comprar panel shows instead of a result after a street search (old “Ahora toca…” cards). */
export interface Prompt { title: string; text: string }

export interface AppState {
  view: View; mode: 'z' | 'h';
  /** the map has its layers: share links and the example can be opened */
  mapReady: boolean;
  D?: Dataset; R?: Rules; loading: string | null;
  cur: Ctx | null; form: Form; example: boolean; prompt: Prompt | null;
  /** id of the panel that should be brought into view after a tap (desktop) or summarised in the sheet (phone) */
  focus: { key: number; fromList: boolean } | null;
  border: { kind: 'point'; p: Record<string, any> } | { kind: 'tri'; i: number } | null;
  setView(v: View): void; setMode(m: 'z' | 'h'): void;
  loaded(D: Dataset, R: Rules): void; setLoading(msg: string | null): void;
  setTodo(fc: FC<OsmProps, PolyGeometry>): void; setAddr(a: Addresses | null): void;
  select(p: LngLat, via: Ctx['via']): void; clearSelection(): void;
  setForm(patch: Partial<Form>): void; setPrompt(p: Prompt | null): void;
  setBorder(b: AppState['border']): void; requestFocus(fromList?: boolean): void;
}

export const useApp = create<AppState>((set, get) => ({
  view: typeof location === 'undefined' ? 'comprar' : parseHash(location.hash),
  mode: 'h', loading: 'Cargando datos…', mapReady: false,
  cur: null, form: { fl: '', lot: '', w: '', park: false, vis: false }, example: false, prompt: null, focus: null, border: null,
  setView: (view) => set({ view }),
  setMode: (mode) => set({ mode }),
  loaded: (D, R) => set({ D, R, loading: null }),
  setLoading: (loading) => set({ loading }),
  setTodo: (fc) => {
    const { D: D0, R, cur } = get();
    if (!D0 || !R) return;
    // a new dataset object, so the map sees the list arrive
    const D = { ...D0, todo: fc };
    // the building under the selected point may only be in the "no floors" list
    if (cur) { const c = context(D, R, cur.p); c.via = cur.via; c.zones = bldZones(D, R, c); set({ D, cur: c }); }
    else set({ D });
  },
  setAddr: (a) => { const { D } = get(); if (D && a) D.addr = a; },
  select: (p, via) => {
    const { D, R } = get();
    if (!D || !R) return;
    const c = context(D, R, p); c.via = via; c.zones = bldZones(D, R, c);
    set({ cur: c, prompt: null });
  },
  clearSelection: () => set({ cur: null }),
  setForm: (patch) => set((s) => ({ form: { ...s.form, ...patch }, example: false })),
  setPrompt: (prompt) => set({ prompt }),
  setBorder: (border) => set({ border }),
  requestFocus: (fromList = false) => set((s) => ({ focus: { key: (s.focus?.key ?? 0) + 1, fromList } })),
}));
