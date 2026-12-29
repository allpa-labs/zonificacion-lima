import { describe, expect, it } from 'vitest';
import { qualityOf, tierOf, type Device } from '../src/city/scene/tier.ts';

const mac: Device = { devicePixelRatio: 2, memory: 8, cores: 10, coarse: false, screen: 900 };
const phone: Device = { devicePixelRatio: 3, memory: 4, cores: 8, coarse: true, screen: 390 };

describe('how much a device draws', () => {
  it('gives a laptop 1.5 pixels per point, no multisampling at that density, a 2048 shadow and the outlines', () => {
    expect(qualityOf(mac)).toEqual({ tier: 'normal', dpr: 1.5, antialias: false, shadow: 2048, profile: true });
  });
  it('keeps multisampling on a plain screen, where it is cheap and edges need it', () => {
    expect(qualityOf({ ...mac, devicePixelRatio: 1 }).antialias).toBe(true);
  });
  it('gives phones and small machines fewer pixels, a 1024 shadow and no outline pass', () => {
    expect(qualityOf(phone)).toEqual({ tier: 'low', dpr: 1.25, antialias: true, shadow: 1024, profile: false });
    for (const d of [{ memory: 4 }, { cores: 4 }, { coarse: true }, { screen: 500 }]) expect(tierOf({ ...mac, ...d })).toBe('low');
  });
  it('trusts what it cannot read: Safari and Firefox do not say how much memory there is', () => {
    expect(tierOf({ ...mac, memory: undefined, cores: undefined })).toBe('normal');
  });
  it('can be forced from the address, to test either on one machine', () => {
    expect(tierOf({ ...mac, asked: 'low' })).toBe('low'); expect(tierOf({ ...phone, asked: 'normal' })).toBe('normal'); expect(tierOf({ ...mac, asked: 'x' })).toBe('normal');
  });
});
