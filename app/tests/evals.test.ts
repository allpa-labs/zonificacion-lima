// Alto against official documents (evals/). Known misses are in the baseline and do not block; any change does.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cambios, correr, juntar } from '../evals/puntuar';
import { indexDataset } from '../src/domain/dataset';

const load = (f: string) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const L = load('evals/casos.json'), R = load('public/data/rules.json'), ps = correr(indexDataset(load('public/data/data.json')), R, L);

describe('Alto against official documents', () => {
  it('keeps the accepted outcomes (if one improved on purpose: npm run eval -- --aceptar)', () => expect(cambios(ps, load('evals/linea-base.json'))).toEqual([]));
  it('names a source for every lot, and each check once', () => {
    for (const c of L.casos) { expect(c.fuente, c.id).toBeTruthy(); if (c.tipo !== 'plano') expect(c.documento, c.id).toBeTruthy(); }
    expect(new Set(ps.map((p) => p.id)).size).toBe(ps.length);
  });
  it('notices a wrong rule', () => {
    const bad = structuredClone(R); bad.rulebooks.ATN2.zones.RDM.rows.find((r: any) => r.lot === 200 && r.use !== 'Unifamiliar').floors = 9;
    expect(cambios(correr(indexDataset(load('public/data/data.json')), bad, L), load('evals/linea-base.json')).join()).toContain('norma-RDM-200/pisos');
  });
  it('does not count a lot whose rough points disagree', () => {
    expect(juntar([{ alto: '6', estado: 'coincide' }, { alto: '5', estado: 'difiere' }]).estado).toBe('ubicación dudosa');
    expect(juntar([{ alto: '6', estado: 'coincide' }, { alto: '6', estado: 'coincide' }]).estado).toBe('coincide');
  });
});
