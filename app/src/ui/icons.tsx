// One icon set on a 20 px grid with a 1.6 px stroke, drawn for this app. Decorative: the button carries the label.
const P = { width: 20, height: 20, viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
export const IconClose = () => <svg {...P}><path d="M5 5l10 10M15 5L5 15" /></svg>;
export const IconShare = () => <svg {...P}><path d="M10 3v10M6.5 6.5L10 3l3.5 3.5" /><path d="M4 11v5h12v-5" /></svg>;
export const IconSearch = () => <svg {...P}><circle cx="9" cy="9" r="5.5" /><path d="M13 13l4 4" /></svg>;
export const IconLocate = () => <svg {...P}><circle cx="10" cy="10" r="5.5" /><circle cx="10" cy="10" r="1.8" fill="currentColor" stroke="none" /><path d="M10 1.5v3M10 15.5v3M1.5 10h3M15.5 10h3" /></svg>;
export const IconLayers = () => <svg {...P}><path d="M10 3l7.5 4L10 11 2.5 7z" /><path d="M2.5 10.5L10 14.5l7.5-4M2.5 14L10 18l7.5-4" /></svg>;
export const IconCube = () => <svg {...P}><path d="M10 2.5l6.5 3.7v7.6L10 17.5l-6.5-3.7V6.2z" /><path d="M10 10v7.5M10 10l6.5-3.8M10 10L3.5 6.2" /></svg>;
/** sun over a block: sun and shadow */
export const IconSun = () => <svg {...P}><circle cx="13" cy="6" r="2.6" /><path d="M13 1.2v1M17.8 6h-1M16.4 2.6l-.7.7M9.6 2.6l.7.7" /><path d="M3 18V10h5v8M3 18h14" /><path d="M8 18l5-4.5" opacity=".55" /></svg>;
/** blocks of different heights: density */
export const IconDensity = () => <svg {...P}><path d="M2.5 17.5h15" /><rect x="3.5" y="10" width="3.5" height="7.5" rx=".6" /><rect x="8.25" y="5" width="3.5" height="12.5" rx=".6" /><rect x="13" y="8" width="3.5" height="9.5" rx=".6" /></svg>;
/** flows joining an avenue: traffic */
export const IconFlow = () => <svg {...P}><path d="M2.5 15.5h15" /><path d="M4 4c0 6 4 11.5 8 11.5M10 3.5c0 5 2.5 9 5.5 11" /><path d="M14 13.5l1.6 1.9-2.4.6" /></svg>;
