import { describe, expect, it } from 'vitest';
import { formInputs, useApp } from '../src/state/store';
import { fullDataset, raw } from './fixtures';

describe('store', () => {
  it('selecting a point computes its context and zones', () => {
    useApp.getState().loaded(fullDataset(), raw('rules'));
    useApp.getState().select([-77.05247, -12.0922], 'link');
    const cur = useApp.getState().cur!;
    expect(cur.z).toBeTruthy();
    expect(cur.via).toBe('link');
    expect(cur.zones === null || Array.isArray(cur.zones)).toBe(true);
  });
  it('typing in the form ends the example and feeds the engine inputs', () => {
    useApp.setState({ example: true });
    useApp.getState().setForm({ lot: '450', park: true });
    const s = useApp.getState();
    expect(s.example).toBe(false);
    expect(formInputs(s.form)).toEqual({ lot: 450, park: true, w: null, res: true, vis: false });
  });
  it('loading the no-floors list gives the map a new dataset to draw, even with nothing selected', () => {
    const D = fullDataset(), fc = D.todo!;
    delete D.todo;
    useApp.setState({ cur: null });
    useApp.getState().loaded(D, raw('rules'));
    const seen: boolean[] = [];
    const un = useApp.subscribe((s, prev) => seen.push(!!s.D?.todo && s.D.todo !== prev.D?.todo));
    useApp.getState().setTodo(fc);
    un();
    expect(seen).toContain(true);
    expect(useApp.getState().D!.todo).toBe(fc);
  });
});
