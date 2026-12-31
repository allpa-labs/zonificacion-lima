// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe as group, expect, it, vi } from 'vitest';
import { lookAround } from '../src/city/around.ts';
import { LOOKS } from '../src/city/looks.ts';
import type { Lens } from '../src/city/scene/scene.ts';
import type { Building, Tile } from '../src/city/types.ts';
import { PlacePanel } from '../src/preview/BuildingPanels.tsx';
import { describe } from '../src/preview/describe.ts';
import { LensPanel } from '../src/preview/LensPanel.tsx';
import { REST, STAY, useIntent } from '../src/preview/usePointing.ts';

const b: Building = { r: [0, 0, 20, 0, 20, 20, 0, 20], how: 0, h: 6, allowed: 24, floorsAllowed: 8, area: 400, zone: 'RDM', sun: { now: 5, then: 3, lost: 2 } };
const tile: Tile = { x: 0, y: 0, buildings: [b], streets: [{ c: 'residential', n: 'Calle Uno', p: [0, 0, 50, 0], today: [20], added: [60] }], greens: [], zones: [], trees: [], facts: null };
const a = lookAround([tile], 0, 0), text = (html: string) => html.replace(/<[^>]+>/g, ' ');
const panel = (lens: Lens, allowed: boolean) => text(renderToStaticMarkup(<LensPanel lens={lens} allowed={allowed} look={LOOKS[2]} a={a} at={null} kept={null} onPoint={() => {}} onKeep={() => {}} moving onMoving={() => {}} onStreet={() => {}} />));
const place = (allowed: boolean) => text(renderToStaticMarkup(<PlacePanel b={b} rule={{ z: 'RDM', d: '', tb: 8 }} allowed={allowed} shades={allowed ? [{ b, lost: 2, metres: 12, angle: 0 }] : null} point={{ point: null, say: () => {} } as any} onRule={() => {}} onNext={() => {}} onCount={() => {}} papers="./" onTry={() => {}} onClose={() => {}} />));
/** Words that tell a future: perdería, llenarían, cabrían, creciera, nuevas. */
const FUTURE = /[a-z](ría|rían)\b|creciera|nuevas|con lo permitido/i;

group('what the page says', () => {
  it.each(['none', 'height', 'sun', 'streets'] as Lens[])('describes only today in the %s layer until something is simulated', (lens) => { expect(panel(lens, false)).not.toMatch(FUTURE); expect(panel(lens, true)).toMatch(FUTURE); });
  it('does the same for one building, and still says what the rule is', () => { expect(place(false)).not.toMatch(FUTURE); expect(place(false)).toContain('la zona permite 8'); expect(place(true)).toContain('+6'); });
  it('does the same beside the cursor', () => {
    for (const lens of ['none', 'height', 'sun', 'streets'] as Lens[]) expect(describe(lens, false, b, 'RDM', null, a.streets.today).title).not.toMatch(FUTURE);
    expect(describe('height', true, b, 'RDM', null, []).title).toBe('2 pisos hoy, 8 con lo permitido'); expect(describe('streets', false, null, undefined, 'Calle Uno', a.streets.today)).toEqual({ point: { row: 'Calle Uno' }, title: 'Ca. Uno: 20 viviendas' });
  });
});

group('hover intent', () => {
  let say: (v: string | null) => void, value: string | null; const root = () => createRoot(document.createElement('div'));
  function Probe() { const i = useIntent<string>((x, y) => x === y); say = i.say; value = i.value; return null; }
  const later = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
  beforeEach(() => { (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; vi.useFakeTimers(); act(() => root().render(<Probe />)); });
  afterEach(() => { vi.useRealTimers(); });
  it('ignores a hand on its way to something else', () => { act(() => say('a')); later(REST - 20); act(() => say(null)); later(STAY * 2); expect(value).toBeNull(); });
  it('answers after a pause, even while the hand keeps moving over the same thing', () => { act(() => say('a')); later(REST / 2); act(() => say('a')); later(REST / 2); expect(value).toBe('a'); });
  it('then follows at once, and does not blink over a gap', () => { act(() => say('a')); later(REST); act(() => say('b')); expect(value).toBe('b'); act(() => say(null)); later(STAY / 2); expect(value).toBe('b'); act(() => say('c')); expect(value).toBe('c'); act(() => say(null)); later(STAY); expect(value).toBeNull(); });
});
