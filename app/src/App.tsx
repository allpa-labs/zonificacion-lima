// Page shell: side panel with the four tabs, the map, and the phone summary sheet. Boot: load the data, then open
// the shared point (?p=) or the example.
import { useEffect, useRef, useState } from 'react';
import { loadAddresses, loadDataset, loadEst, loadRoads, loadTodo } from './data/load';
import { BordesView, showTri } from './features/bordes/BordesView';
import { ComprarView } from './features/comprar/ComprarView';
import { MapearView } from './features/mapear/MapearView';
import { VecinosView } from './features/vecinos/VecinosView';
import { Legend } from './map/Legend';
import { mapRef } from './map/mapRef';
import { MapView, type MapEvents } from './map/MapView';
import { Dock, MapTools } from './map/MapTools';
import { useApp } from './state/store';
import { parseHash, parseQuery, type View } from './state/url';
import { feedback, hideSheet, phone, showMap, useToast } from './ui/feedback';
import { PlaceCard } from './ui/PlaceCard';
import { Sources } from './ui/Sources';
import { Tabs } from './ui/Tabs';
import { altoURL } from './ui/links';
import { IconLocate } from './ui/icons';

const GEO_HELP = 'Si estás en tu edificio, el mapa te lleva directo a él.';
const GEO_BUSY = 'Buscando tu ubicación…';
const GEO_ERR = 'No pudimos obtener tu ubicación. Revisa que el navegador tenga permiso, o toca tu edificio en el mapa.';
const DATA = 'data/';
const LOAD_ERR = 'No se pudieron cargar los datos.';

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
          // the 3D model links to the list of papers, which is far down
          if (new URLSearchParams(location.search).has('pedir')) afterRender(() => { useApp.getState().setDetent('full'); document.getElementById('pedir')?.scrollIntoView({ block: 'start' }); });
        } else {
          useApp.setState((st) => ({ form: { ...st.form, fl: '10' }, example: true }));
          map?.jumpTo({ center: [-77.0505, -12.0935], zoom: 14.6 });
          s.select([-77.05247, -12.0922], 'link');
        }
      };
      if (useApp.getState().mapReady) go();
      else { const un = useApp.subscribe((st) => { if (st.mapReady) { un(); go(); } }); }
      loadAddresses(DATA).then((a) => s.setAddr(a)).catch((e) => console.error(e));
      // the estimated heights wait for the outlines, so the model is rebuilt once with both
      loadTodo(DATA).then((t) => { s.setTodo(t); return loadEst(DATA); }).then((e) => { if (e) s.setEst(e); return loadRoads(DATA); }).then((roads) => useApp.setState({ roads })).catch((e) => console.error(e));
    }).catch((err) => { s.setLoading(LOAD_ERR); console.error(err); });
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
    onGeoError: () => { geoAsked.current = false; setGeoHelp(GEO_ERR); },
  };
  const useMyLocation = () => {
    // as on the old page, the button only works once the data and the map are ready
    const st = useApp.getState();
    if (!st.D || !st.mapReady) return;
    if (st.view === 'bordes') location.hash = 'comprar';
    geoAsked.current = true; setGeoHelp(GEO_BUSY);
    mapRef.geo?.trigger();
  };

  const D = useApp((s) => s.D), R = useApp((s) => s.R), cur = useApp((s) => s.cur), detent = useApp((s) => s.detent), setDetent = useApp((s) => s.setDetent);
  const showDock = useApp((s) => s.analysis !== 'none' || s.threeD);
  const toast = useToast((t) => t.msg);
  // phones: drag the handle (or tap it) to move the sheet between its three heights
  const drag = useRef<{ y: number } | null>(null);
  const ORDER = ['peek', 'half', 'full'] as const;
  const onDown = (e: React.PointerEvent) => { drag.current = { y: e.clientY }; };
  const onUp = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const dy = e.clientY - drag.current.y, i = ORDER.indexOf(detent);
    drag.current = null;
    if (Math.abs(dy) < 8) setDetent(ORDER[(i + 1) % 3]);
    else setDetent(ORDER[Math.max(0, Math.min(2, i + (dy < 0 ? 1 : -1) * (Math.abs(dy) > 220 ? 2 : 1)))]);
  };

  return (
    <div className="app" data-detent={detent}>
      <MapView events={events}>
        {loading ? (
          <div className={`loading${loading === LOAD_ERR ? ' err' : ''}`} id="loading" role={loading === LOAD_ERR ? 'alert' : 'status'}>
            <span>{loading}</span>
            {loading === LOAD_ERR ? <button type="button" className="pri" onClick={() => location.reload()}>Reintentar</button> : null}
          </div>
        ) : null}
        <MapTools />
        {showDock ? <Dock /> : <Legend />}
        {toast ? <div className="toast" role="status" onClick={hideSheet}>{toast}</div> : null}
      </MapView>
      <aside aria-label="Panel" data-place={cur && view !== 'bordes' ? '' : undefined}>
        <div className="grab" onPointerDown={onDown} onPointerUp={onUp} role="button" tabIndex={0} aria-label="Mover el panel"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setDetent(ORDER[(ORDER.indexOf(detent) + 1) % 3]); }}><span /></div>
        <div className="brand">
          <h1>Cuántos pisos</h1>
          <button id="geo-btn" type="button" onClick={useMyLocation} aria-busy={geoHelp === GEO_BUSY} title="Usar mi ubicación"><IconLocate />Mi ubicación</button>
        </div>
        <p className={`geohelp${geoHelp === GEO_ERR ? ' err' : ''}`} id="geo-help" role="status" hidden={geoHelp === GEO_HELP}>{geoHelp}</p>
        <Tabs view={view} />
        {D && R && cur && view !== 'bordes' ? <PlaceCard D={D} R={R} cur={cur} /> : null}
        <section className={`view${view === 'comprar' ? ' on' : ''}`} id="v-comprar"><ComprarView onPicked={() => afterRender(() => feedback(viewCard('comprar'), true))} /></section>
        <section className={`view${view === 'vecinos' ? ' on' : ''}`} id="v-vecinos"><VecinosView /></section>
        <section className={`view${view === 'mapear' ? ' on' : ''}`} id="v-mapear"><MapearView /></section>
        <section className={`view${view === 'bordes' ? ' on' : ''}`} id="v-bordes"><BordesView /></section>
        <p className="about">Magdalena del Mar, Jesús María y San Isidro. Zonificación vigente del IMP con las ordenanzas convertidas en reglas, y la fuente de cada cifra.</p>
        <p className="more"><a href={cur?.d ? altoURL(cur.p, { name: cur.street }) : './modelo.html'}>El barrio en 3D</a><a href="./cambios.html">Cambios de zonificación</a></p>
        <Sources />
      </aside>
    </div>
  );
}
export { phone, showMap };
