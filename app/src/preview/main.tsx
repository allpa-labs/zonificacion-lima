import '@fontsource-variable/geist';
import { createRoot } from 'react-dom/client';
import { StaticCity } from '../city/source.ts';
import { Neighbourhood } from './Neighbourhood.tsx';
createRoot(document.getElementById('root')!).render(<Neighbourhood source={new StaticCity('./data/city/')} />);
