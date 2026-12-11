import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';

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
