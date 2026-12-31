// Everything the 3D and analysis layers need, built once per dataset (and again when the "no floors" list or the
// estimated heights arrive).
import { Bins, buildBuildings, type Building, type HeightEstimates } from './buildings';
import { calibrate, crowdGrid, impactK, type Grid, type ImpactK } from './crowding';
import { assign, avenueNodes, streetGraph, towards, type Flows, type Graph, type TrafficK } from './traffic';
import type { Dataset, Rules } from './types';

export interface Model {
  B: Building[]; bins: Bins<Building>; grid: Grid; G: Graph; flows: Flows; K: ImpactK; TK: TrafficK;
  /** how many outlines have a height from OSM, estimated by satellite, or none yet */
  count: { osm: number; estimado: number; none: number };
}

export function buildModel(D: Dataset, R: Rules, est: HeightEstimates | null): Model {
  const B = buildBuildings(D, est, R), K = impactK(R), TK = { peak_trips_per_car: 0.4, ...(R.traffic ?? {}) };
  // scale to the census only once every outline is in (the "no floors" list arrives after the first build)
  if (D.todo) K.calib = calibrate(B, K, R.impact?.census?.n);
  const G = streetGraph(D.streets), T = towards(G, avenueNodes(G, D.roads));
  const count = { osm: 0, estimado: 0, none: 0 };
  for (const b of B) count[b.src]++;
  return { B, bins: new Bins(B), grid: crowdGrid(B, K), G, flows: assign(G, T, B, K, TK), K, TK, count };
}
