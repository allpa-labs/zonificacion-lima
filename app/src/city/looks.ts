// The three looks of the model, as data. A look changes colours and weights, never geometry or numbers.
/** What a block is for. Every zone code of Lima's rules falls into one of these. */
export const FAMILIES = ['low', 'mid', 'high', 'shops', 'public', 'open', 'other'] as const;
export type Family = (typeof FAMILIES)[number];
export function familyOf(z?: string): Family {
  if (!z) return 'other';
  if (z === 'RDB') return 'low';
  if (z === 'RDM') return 'mid';
  if (/^(RDMA|RDA|VT)$/.test(z)) return 'high';
  if (/^C/.test(z)) return 'shops';
  if (z === 'ZRP') return 'open';
  if (/^(E|H|OU)/.test(z)) return 'public';
  return 'other';
}

export interface Look {
  id: 'linea' | 'luna' | 'sol';
  paper: string; ink: string;
  /** block colour per zone family; streets are the paper between them */
  blocks: Record<Family, string>;
  green: string; tree: string; wall: string; roof: string;
  /** what would be added, sunlight today, sunlight that would be lost, over the zoning limit */
  added: string; sun: string; lost: string; over: string;
  shade: string;
  /** 0..1: soft shade in corners and courtyards, cast shadow, shadow as hatching, floor lines, corner lines, outer profile */
  ao: number; shadow: number; hatch: number; floors: number; edges: number; profile: number;
  /** street axis lines, and trees as overlapping circles instead of spheres */
  axis: number; flatTrees: boolean;
}
const all = (c: string): Record<Family, string> => ({ low: c, mid: c, high: c, shops: c, public: c, open: c, other: c });

/** Cars from homes drive over a ribbon of their own colour, so they are a lighter shade of it. */
export const shade = (hex: string) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.45 + 255 * 0.55).toString(16).padStart(2, '0')).join('');
export const LOOKS: Look[] = [
  { id: 'linea', paper: '#fbfcfb', ink: '#16211d', blocks: all('#ffffff'), green: '#edf1ea', tree: '#a9b8a6', wall: '#ffffff', roof: '#ffffff', added: '#c9dc3c', sun: '#e2ab2f', lost: '#3a4fc0', over: '#c81e42', shade: '#2c3a35', ao: 0.1, shadow: 0.05, hatch: 1, floors: 0.3, edges: 0.62, profile: 0.9, axis: 0.5, flatTrees: true },
  { id: 'luna', paper: '#e8ecec', ink: '#1d2826', blocks: all('#f3f5f4'), green: '#dbe4d8', tree: '#c3d0c0', wall: '#ffffff', roof: '#ffffff', added: '#d3e257', sun: '#e2ab2f', lost: '#4157c4', over: '#c81e42', shade: '#46565a', ao: 0.75, shadow: 0.42, hatch: 0, floors: 0.1, edges: 0.22, profile: 0.28, axis: 0, flatTrees: false },
  { id: 'sol', paper: '#fdfdfb', ink: '#24352d', blocks: { low: '#e4e7b9', mid: '#cdd6a4', high: '#afbf98', shops: '#ead79a', public: '#d8d3e2', open: '#93ab86', other: '#e9ebe4' }, green: '#8ca67e', tree: '#3f6b56', wall: '#fffffb', roof: '#fffffb', added: '#e3b13a', sun: '#e2ab2f', lost: '#3a4270', over: '#b5382a', shade: '#2f4a40', ao: 0.4, shadow: 0.4, hatch: 0, floors: 0.16, edges: 0.42, profile: 0.6, axis: 0.35, flatTrees: true },
];
