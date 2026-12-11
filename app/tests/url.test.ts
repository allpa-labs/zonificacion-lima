import { describe, expect, it } from 'vitest';
import { parseHash, parseQuery } from '../src/state/url';

describe('share links', () => {
  it('unknown or empty hash opens Comprar', () => {
    expect(parseHash('#foo')).toBe('comprar');
    expect(parseHash('')).toBe('comprar');
    expect(parseHash('#bordes')).toBe('bordes');
  });
  it('a malformed point is ignored', () => {
    expect(parseQuery('?p=abc').p).toBeNull();
    expect(parseQuery('?p=1').p).toBeNull();
    expect(parseQuery('?p=1,2,3').p).toBeNull();
  });
  it('reads point and form values', () => {
    expect(parseQuery('?p=-77.05,-12.09&f=12&lot=300&w=20&vis=1&park=0')).toEqual({ p: [-77.05, -12.09], f: '12', lot: '300', w: '20', vis: true, park: false });
  });
});
