// Page shell: side panel with the four tabs, the map, and the phone summary sheet. Boot: load the data, then open
// the shared point (?p=) or the example.
import { useEffect, useRef, useState } from 'react';
import { loadAddresses, loadDataset, loadTodo } from './data/load';
import { BordesView, showTri } from './features/bordes/BordesView';
import { ComprarView } from './features/comprar/ComprarView';
import { MapearView } from './features/mapear/MapearView';
import { VecinosView } from './features/vecinos/VecinosView';
import { LayerControl } from './map/LayerControl';
import { Legend } from './map/Legend';
import { mapRef } from './map/mapRef';
import { MapView, type MapEvents } from './map/MapView';
import { useApp } from './state/store';
import { parseHash, parseQuery, type View } from './state/url';
import { feedback, hideSheet, showMap } from './ui/feedback';
import { Sheet } from './ui/Sheet';
import { Sources } from './ui/Sources';
import { Tabs } from './ui/Tabs';

const GEO_HELP = 'Si estás en tu edificio, el mapa te lleva directo a él.';
const DATA = 'data/';

/** The card that sums up the current result, per tab (old viewCard). */
function viewCard(view: View): HTMLElement | null {
  const $ = (id: string) => document.getElementById(id);
  if (view === 'comprar') return $('buyer')?.querySelector<HTMLElement>('.verdict') || $('buyer');
  return $(view === 'vecinos' ? 'neigh' : view === 'mapear' ? 'mbld' : 'binfo');
}
/** Run after React has drawn the new result. */
const afterRender = (f: () => void) => requestAnimationFrame(() => setTimeout(f));

export function App() {
  const view = useApp((s) => s.view), loading = useApp((s) => s.loading);
  const [geoHelp, setGeoHelp] = useState(GEO_HELP);
  const geoAsked = useRef(false);

  // tabs follow the hash
  useEffect(() => {
    const route = () => { useApp.getState().setView(parseHash(location.hash)); hideSheet(); };
    window.addEventListener('hashchange', route);
    return () => window.removeEventListener('hashchange', route);
  }, []);

  // boot
  useEffect(() => {
    const s = useApp.getState();
    loadDataset(DATA, s.setLoading).then(({ D, R }) => {
      s.loaded(D, R);
      const Q = parseQuery(location.search), go = () => {
        const map = mapRef.current;
        if (Q.p) {
          useApp.setState({ example: false });
          useApp.setState((st) => ({ form: { ...st.form, fl: Q.f || '', lot: Q.lot || '', w: Q.w || '', vis: Q.vis, park: Q.park } }));
          map?.jumpTo({ center: Q.p, zoom: 16 });
          s.select(Q.p, 'link');
        } else {
          useApp.setState((st) => ({ form: { ...st.form, fl: '10' }, example: true }));
          map?.jumpTo({ center: [-77.0505, -12.0935], zoom: 14.6 });
          s.select([-77.05247, -12.0922], 'link');
        }
      };
      if (useApp.getState().mapReady) go();
      else { const un = useApp.subscribe((st) => { if (st.mapReady) { un(); go(); } }); }
      loadAddresses(DATA).then((a) => s.setAddr(a)).catch((e) => console.error(e));
      loadTodo(DATA).then((t) => s.setTodo(t)).catch((e) => console.error(e));
    }).catch((err) => { s.setLoading('No se pudieron cargar los datos.'); console.error(err); });
  }, []);

  const events: MapEvents = {
    onSelect: (via) => {
      if (via === 'geo') { setGeoHelp(GEO_HELP); const asked = geoAsked.current; geoAsked.current = false; afterRender(() => feedback(viewCard(useApp.getState().view), asked)); }
      else afterRender(() => feedback(viewCard(useApp.getState().view)));
    },
    onBorder: () => {
      const b = useApp.getState().border;
      if (b?.kind === 'tri') showTri(b.i); else afterRender(() => feedback(document.getElementById('binfo')));
    },
    onGeoError: () => { geoAsked.current = false; setGeoHelp('No pudimos obtener tu ubicación. Revisa que el navegador tenga permiso, o toca tu edificio en el mapa.'); },
  };
  const useMyLocation = () => {
    // as on the old page, the button only works once the data and the map are ready
    const st = useApp.getState();
    if (!st.D || !st.mapReady) return;
    if (st.view === 'bordes') location.hash = 'comprar';
    geoAsked.current = true; setGeoHelp('Buscando tu ubicación…');
    mapRef.geo?.trigger();
  };

  return (
    <>
      <div className="app">
        <aside>
          <h1>¿Cuántos pisos se pueden construir aquí?</h1>
          <button className="pri" id="geo-btn" type="button" onClick={useMyLocation}>Usar mi ubicación</button>
          <p className="soft geohelp" id="geo-help">{geoHelp}</p>
          <p className="soft">Magdalena del Mar, Jesús María y San Isidro. Zonificación vigente del IMP con las ordenanzas convertidas en reglas, y la fuente de cada cifra.</p>
          <Tabs view={view} />
          <section className={`view${view === 'comprar' ? ' on' : ''}`} id="v-comprar"><ComprarView onPicked={() => afterRender(() => feedback(viewCard('comprar'), true))} /></section>
          <section className={`view${view === 'vecinos' ? ' on' : ''}`} id="v-vecinos"><VecinosView /></section>
          <section className={`view${view === 'mapear' ? ' on' : ''}`} id="v-mapear"><MapearView /></section>
          <section className={`view${view === 'bordes' ? ' on' : ''}`} id="v-bordes"><BordesView /></section>
          <Sources />
        </aside>
        <MapView events={events}>
          {loading ? <div className="loading" id="loading">{loading}</div> : null}
          <LayerControl />
          <Legend />
        </MapView>
      </div>
      <Sheet />
    </>
  );
}
export { showMap };
