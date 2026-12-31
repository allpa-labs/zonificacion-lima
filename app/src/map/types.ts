import type { Map as MLMap } from 'maplibre-gl';
import type { ReactNode } from 'react';
import type { Model } from '../domain/analysis';
import type { Day } from '../domain/daylight';
import type { Ctx } from '../domain/engine';
import type { Dataset } from '../domain/types';
import type { RoadFile } from '../city/roads.ts';
import type { Analysis, Rush, ScenarioView } from '../state/store';
import type { View } from '../state/url';

export interface MapViewState {
  view: View; mode: 'z' | 'h';
  threeD?: boolean; analysis?: Analysis; scenario?: ScenarioView; day?: Day; hour?: number;
  /** streets with their homes, the rush hour in view, and whether cars may move */
  roads?: RoadFile | null; rush?: Rush; moving?: boolean;
  model?: Model | null; cur?: Ctx | null;
}

/** One map layer (or a small group of layers that belong together): its sources, styling, and how it reacts to
 *  the tab and the base-layer toggle. Project 2 adds deck.gl modules with the same shape. */
export interface MapLayerModule {
  id: string;
  label?: string;
  group: 'base' | 'context' | 'analysis';
  /** MapLibre layer ids this module owns, in drawing order. */
  layerIds: string[];
  add(map: MLMap, D: Dataset, s: MapViewState): void;
  update?(map: MLMap, s: MapViewState): void;
  legend?(s: MapViewState): ReactNode;
}
