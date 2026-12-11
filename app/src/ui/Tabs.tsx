import type { View } from '../state/url';

const TABS: [View, string][] = [['comprar', 'Comprar'], ['vecinos', 'Mi barrio'], ['bordes', 'Límites'], ['mapear', 'Colaborar']];
export const Tabs = ({ view }: { view: View }) => (
  <nav className="tabs" aria-label="Vistas">
    {TABS.map(([v, label]) => <a key={v} href={`#${v}`} data-v={v} aria-current={v === view ? 'page' : undefined}>{label}</a>)}
  </nav>
);
