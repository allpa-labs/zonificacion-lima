import '@fontsource-variable/geist';
import { createRoot } from 'react-dom/client';
import { CountedCity, Counts } from '../city/counts.ts';
import { SMALLEST_LOT } from '../city/grid.ts';
import { StaticCity } from '../city/source.ts';
import { Catch } from './Fallback.tsx';
import { Neighbourhood } from './Neighbourhood.tsx';
const store = () => { try { return localStorage; } catch { return null; } };   // blocked in some private windows
const counts = new Counts(store()), source = new CountedCity(new StaticCity('./data/city/'), counts, SMALLEST_LOT);
createRoot(document.getElementById('root')!).render(<Catch><Neighbourhood source={source} counts={counts} /></Catch>);
