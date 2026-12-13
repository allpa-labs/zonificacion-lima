// Map colours that follow the page theme, so the map and the floating panels are both light or both dark.
// Read once when the layers are added (a theme change applies on the next load).
const dark = () => {
  if (typeof document === 'undefined') return false;
  const t = document.documentElement.dataset.theme;
  if (t) return t === 'dark';
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
};
export const T = {
  get dark() { return dark(); },
  get ink() { return dark() ? '#e6eef0' : '#13242e'; },
  get land() { return dark() ? '#0d1c24' : '#fbfbf2'; },
  get halo() { return dark() ? 'rgba(13,28,36,.92)' : 'rgba(255,254,248,.95)'; },
};
