// How much drawing a device can take, decided once when the page opens. Phones and small machines get fewer pixels,
// a smaller shadow map and no outline pass; everyone else gets a pixel ratio that a laptop can keep up with.
export type Tier = 'normal' | 'low';
export interface Quality {
  tier: Tier;
  /** the most canvas pixels per CSS pixel */
  dpr: number;
  /** multisampling: not worth it once there are this many pixels */
  antialias: boolean;
  /** side of the sun's depth map, in pixels */
  shadow: number;
  /** the outline (profile) pass */
  profile: boolean;
}
export interface Device {
  devicePixelRatio: number;
  /** GB, from navigator.deviceMemory (Chrome only, capped at 8) */
  memory?: number;
  /** logical cores */
  cores?: number;
  /** the main pointer is a finger */
  coarse: boolean;
  /** the screen's shorter side, in CSS pixels */
  screen: number;
  /** ?tier=low or ?tier=normal, to test one on any machine */
  asked?: string | null;
}

export function tierOf(d: Device): Tier {
  if (d.asked === 'low' || d.asked === 'normal') return d.asked;
  return (d.memory !== undefined && d.memory <= 4) || (d.cores !== undefined && d.cores <= 4) || d.coarse || d.screen < 600 ? 'low' : 'normal';
}

export function qualityOf(d: Device): Quality {
  const tier = tierOf(d), dpr = tier === 'low' ? 1.25 : 1.5;
  return { tier, dpr, antialias: Math.min(d.devicePixelRatio, dpr) < 1.5, shadow: tier === 'low' ? 1024 : 2048, profile: tier === 'normal' };
}

/** This browser, as `qualityOf` wants it. */
export function thisDevice(): Device {
  const n = navigator as Navigator & { deviceMemory?: number }, s = typeof screen === 'undefined' ? null : screen;
  return {
    devicePixelRatio: window.devicePixelRatio || 1, memory: n.deviceMemory, cores: n.hardwareConcurrency || undefined,
    coarse: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches, screen: s ? Math.min(s.width, s.height) : 1000,
    asked: new URLSearchParams(location.search).get('tier'),
  };
}
