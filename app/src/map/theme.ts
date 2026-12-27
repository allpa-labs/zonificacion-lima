// Map colours that follow the page theme, so the map and the floating panels are both light or both dark.
// Read once when the layers are added (a theme change applies on the next load). The semantic colours match the
// CSS tokens in styles/app.css: each one has a single job on the map and in the panel.
const dark = () => {
  if (typeof document === 'undefined') return false;
  const t = document.documentElement.dataset.theme;
  if (t) return t === 'dark';
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
};
const pick = (light: string, night: string) => (dark() ? night : light);
export const T = {
  get dark() { return dark(); },
  /** text and strong lines */
  get ink() { return pick('#1C2024', '#EDEEF0'); },
  /** secondary lines and labels */
  get ink2() { return pick('#60646C', '#A0A3AA'); },
  /** map ground (blocks without data) */
  get land() { return pick('#E9EBEE', '#1C1D20'); },
  /** street spaces between the fills */
  get street() { return pick('#FFFFFF', '#2A2C30'); },
  get halo() { return pick('rgba(255,255,255,.95)', 'rgba(17,17,19,.92)'); },
  /** the selected place: pin, outline, ring, searched street */
  get here() { return pick('#0B68CB', '#70B8FF'); },
  /** what the zoning would allow: ghost volumes, new shadows, increases */
  get allowed() { return pick('#6E56CF', '#9B8AFB'); },
  /** warnings and disputes only */
  get alert() { return pick('#CE2C31', '#FF6369'); },
  /** medium priority (Colaborar) */
  get warn() { return pick('#AB6400', '#FFC53D'); },
};
