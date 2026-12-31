// App state shared by the map and the panels.
import { create } from 'zustand';
import type { Model } from '../domain/analysis';
import type { RoadFile } from '../city/roads.ts';
import type { HeightEstimates } from '../domain/buildings';
import type { Day } from '../domain/daylight';
import { bldZones, context, type Ctx } from '../domain/engine';
import type { Addresses, Dataset, FC, Inputs, LngLat, OsmProps, PolyGeometry, Rules } from '../domain/types';
import { buildModelAsync } from './compute';
import { parseHash, type View } from './url';

/** The Comprar form, as typed. */
export interface Form { fl: string; lot: string; w: string; park: boolean; vis: boolean }
export const formInputs = (f: Form): Inputs => ({ lot: +f.lot || null, park: f.park, w: +f.w || null, res: true, vis: f.vis });
export const formFloors = (f: Form): number | null => +f.fl || null;

/** What the Comprar panel shows instead of a result after a street search (old “Ahora toca…” cards). */
export interface Prompt { title: string; text: string }

export type Analysis = 'none' | 'sol' | 'densidad' | 'trafico';
/** hoy: today's buildings · max: what zoning allows (a typical 300 m² lot) · inc: the difference (crowding only) */
export type ScenarioView = 'hoy' | 'max' | 'inc';
/** the two rush hours: leaving home, 7 to 9, and coming back, 17 to 20 */
export type Rush = 'out' | 'in';
/** phone bottom sheet height */
export type Detent = 'peek' | 'half' | 'full';

export interface AppState {
  view: View; mode: 'z' | 'h';
  threeD: boolean; analysis: Analysis; scenario: ScenarioView; day: Day; hour: number; detent: Detent;
  /** buildings and grids for the 3D and analysis layers; rebuilt when the lazy files arrive */
  model: Model | null; est: HeightEstimates | null;
  /** streets with the homes behind them, for the traffic layer; arrives after the map */
  roads: RoadFile | null; rush: Rush;
  /** the map has its layers: share links and the example can be opened */
  mapReady: boolean;
  D?: Dataset; R?: Rules; loading: string | null;
  cur: Ctx | null; form: Form; example: boolean; prompt: Prompt | null;
  /** id of the panel that should be brought into view after a tap (desktop) or summarised in the sheet (phone) */
  focus: { key: number; fromList: boolean } | null;
  border: { kind: 'point'; p: Record<string, any> } | { kind: 'tri'; i: number } | null;
  setView(v: View): void; setMode(m: 'z' | 'h'): void;
  set3D(on: boolean): void; setAnalysis(a: Analysis): void; setScenario(s: ScenarioView): void; setSun(day: Day, hour: number): void;
  setDetent(d: Detent): void; setEst(e: HeightEstimates | null): void;
  loaded(D: Dataset, R: Rules): void; setLoading(msg: string | null): void;
  setTodo(fc: FC<OsmProps, PolyGeometry>): void; setAddr(a: Addresses | null): void;
  select(p: LngLat, via: Ctx['via']): void; /** the example's floors are ours: they do not follow the reader to another place */ leaveExample: () => void;
   clearSelection(): void;
  setForm(patch: Partial<Form>): void; setPrompt(p: Prompt | null): void;
  setBorder(b: AppState['border']): void; requestFocus(fromList?: boolean): void;
}

export const useApp = create<AppState>((set, get) => ({
  view: typeof location === 'undefined' ? 'comprar' : parseHash(location.hash),
  mode: 'h', loading: 'Cargando datos…', mapReady: false,
  threeD: false, analysis: 'none', scenario: 'hoy', day: 'jun', hour: 9, detent: 'peek', model: null, est: null, roads: null, rush: 'out',
  cur: null, form: { fl: '', lot: '', w: '', park: false, vis: false }, example: false, prompt: null, focus: null, border: null,
  setView: (view) => set({ view }),
  setMode: (mode) => set({ mode }),
  set3D: (threeD) => set({ threeD }),
  setAnalysis: (analysis) => set((s) => ({ analysis, scenario: analysis !== 'densidad' && s.scenario === 'inc' ? 'max' : s.scenario })),
  setScenario: (scenario) => set({ scenario }),
  setSun: (day, hour) => set({ day, hour }),
  setDetent: (detent) => set({ detent }),
  setEst: (est) => { set({ est }); rebuild(get, set); },
  loaded: (D, R) => { set({ D, R, loading: null }); rebuild(get, set); },
  setLoading: (loading) => set({ loading }),
  setTodo: (fc) => {
    const { D: D0, R, cur } = get();
    if (!D0 || !R) return;
    // a new dataset object, so the map sees the list arrive
    const D = { ...D0, todo: fc };
    // the building under the selected point may only be in the "no floors" list
    if (cur) { const c = context(D, R, cur.p); c.via = cur.via; c.zones = bldZones(D, R, c); set({ D, cur: c }); }
    else set({ D });
    rebuild(get, set);
  },
  setAddr: (a) => { const { D } = get(); if (D && a) D.addr = a; },
  select: (p, via) => {
    const { D, R } = get();
    if (!D || !R) return;
    const c = context(D, R, p); c.via = via; c.zones = bldZones(D, R, c);
    set({ cur: c, prompt: null });
  },
  leaveExample: () => set((s) => (s.example ? { example: false, form: { ...s.form, fl: '' } } : {})),
  clearSelection: () => set({ cur: null }),
  setForm: (patch) => set((s) => ({ form: { ...s.form, ...patch }, example: false })),
  setPrompt: (prompt) => set({ prompt }),
  setBorder: (border) => set({ border }),
  requestFocus: (fromList = false) => set((s) => ({ focus: { key: (s.focus?.key ?? 0) + 1, fromList } })),
}));

/** Rebuild the analysis model from the data loaded so far. */
function rebuild(get: () => AppState, set: (p: Partial<AppState>) => void) {
  const { D, R, est } = get();
  if (!D || !R) return;
  // off the main thread; a newer build (more data arrived) supersedes this one
  buildModelAsync(D, R, est).then((model) => { if (model) set({ model }); }, (e) => console.error(e));
}
