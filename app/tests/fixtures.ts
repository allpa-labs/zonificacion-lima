import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { indexDataset, indexFC } from '../src/domain/dataset';
import type { Dataset } from '../src/domain/types';

const here = (p: string) => new URL(p, import.meta.url);
export const raw = (n: string) => JSON.parse(readFileSync(here(`./fixtures/${n}.json`), 'utf8'));

export interface GoldenCase { pi: number; inp: any; F: number | null; engine: number; buyer: number }
export interface Golden {
  table: string[]; points: { p: [number, number]; neigh: number; bld: number }[]; cases: GoldenCase[];
  tri: number[]; binfo: number[]; disp: number; mapear: number; kpis: string[]; conf: number; tris: number;
  search: { q: string; items: string[]; msg: string }[];
}
let g: Golden | null = null;
export const golden = (): Golden => (g ??= JSON.parse(gunzipSync(readFileSync(here('./fixtures/golden.json.gz'))).toString()));

/** The pinned data, indexed, with the lazy files loaded: the state a person sees once the page has loaded. */
export function fullDataset(): Dataset {
  const D = indexDataset(raw('data'));
  D.todo = indexFC(raw('osm_todo'));
  D.addr = raw('addresses');
  return D;
}

/** Where two texts first differ, with some context around it. */
export function firstDiff(got: string, want: string) {
  let i = 0; while (got[i] === want[i]) i++;
  return `at ${i}\nWANT …${want.slice(Math.max(0, i - 80), i + 120)}\nGOT  …${got.slice(Math.max(0, i - 80), i + 120)}`;
}
