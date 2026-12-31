// Creates the MapLibre map once, adds the layer modules when the data is in, and keeps the map in step with the
// store: tab and base-layer toggle, the pin and its 250 m ring, taps and geolocation.
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import { cen, inPoly, ringPolygon } from '../domain/geometry';
import { useApp } from '../state/store';
import { mapRef } from './mapRef';
import { phone } from '../ui/feedback';
import { allowedAt } from '../domain/buildings';
import { buildingAt, hoverAt } from './layers/analysis';
import { addAll, updateAll } from './registry';
import { ATTRIBUTION, baseStyle, MAP_LOCALE } from './style';

/** Store fields the map layers follow. */
const KEYS = ['view', 'mode', 'cur', 'threeD', 'analysis', 'scenario', 'day', 'hour', 'model', 'roads', 'rush', 'moving'] as const;
const viewState = (s: ReturnType<typeof useApp.getState>) => ({ view: s.view, mode: s.mode, threeD: s.threeD, analysis: s.analysis, scenario: s.scenario, day: s.day, hour: s.hour, model: s.model, cur: s.cur, roads: s.roads, rush: s.rush, moving: s.moving });

const HERE = () => location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

export interface MapEvents {
  /** a tap or a geolocation fix selected a point */
  onSelect(via: 'tap' | 'geo'): void;
  /** a tap on a border point or a tripoint in the Límites tab */
  onBorder(): void;
  onGeoError(): void;
}

export function MapView({ events, children }: { events: MapEvents; children?: React.ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const ev = useRef(events);
  ev.current = events;

  useEffect(() => {
    const map = new maplibregl.Map({ container: el.current!, center: [-77.045, -12.095], zoom: 13.4, attributionControl: false, locale: MAP_LOCALE, style: baseStyle(HERE()) });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    const geo = new maplibregl.GeolocateControl({ positionOptions: { enableHighAccuracy: true }, fitBoundsOptions: { maxZoom: 17 }, showAccuracyCircle: false });
    mapRef.geo = geo;
    map.addControl(geo, 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: ATTRIBUTION }));
    // start the attribution folded: on phones the open box covers the map
    map.once('load', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); } });

    const pinEl = document.createElement('div');
    pinEl.className = 'pin';
    const pin = new maplibregl.Marker({ element: pinEl, anchor: 'bottom' });
    let ready = false, styleLoaded = false;
    // the short answer at the pin; the panel holds the detail
    const call = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: [0, -34], className: 'callout', maxWidth: '240px' });
    const callout = () => {
      const s = useApp.getState();
      // the panel states the answer; the callout is for phones, when the sheet is lowered and hides it
      if (!s.cur || !s.D || s.view === 'bordes' || !phone() || s.detent !== 'peek') { call.remove(); return; }
      const a = allowedAt(s.D, s.cur.p), b = buildingAt(s.model, s.cur.p);
      const today = b && b.floors ? `${b.floors} hoy${b.src === 'estimado' ? ' (est.)' : ''}` : b ? 'altura sin dato' : 'sin contorno';
      const el = document.createElement('div');
      const big = document.createElement('b'); big.textContent = a.floors ? `${a.floors} pisos` : 'Sin altura fijada';
      const sm = document.createElement('span'); sm.textContent = a.floors ? `permitidos, ${today}` : today;
      el.append(big, sm);
      call.setLngLat(s.cur.p).setDOMContent(el).addTo(map);
    };

    const sync = () => {
      if (!ready) return;
      const s = useApp.getState();
      updateAll(map, viewState(s));
      if (s.cur) {
        pin.setLngLat(s.cur.p).addTo(map);
        (map.getSource('ring') as maplibregl.GeoJSONSource).setData(ringPolygon(s.cur.p));
      } else {
        pin.remove();
        // the 250 m ring goes with the place
        (map.getSource('ring') as maplibregl.GeoJSONSource).setData({ type: 'FeatureCollection', features: [] });
      }
      pinEl.style.display = s.view === 'bordes' ? 'none' : '';
      callout();
    };

    const start = () => {
      const s = useApp.getState();
      if (!s.D || ready || !styleLoaded) return;
      addAll(map, s.D, viewState(s));
      for (const f of s.D.districts.features) {
        const c = cen(f);
        if (!inPoly(c, f.geometry)) continue;
        const d = document.createElement('div');
        d.className = 'dlabel'; d.textContent = f.properties.n;
        new maplibregl.Marker({ element: d }).setLngLat(c).addTo(map);
      }
      for (const id of ['tri-pt', 'b-pt']) {
        map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
      }
      ready = true;
      sync();
      useApp.setState({ mapReady: true });
    };
    map.on('load', () => { styleLoaded = true; start(); });
    const unsub = useApp.subscribe((s, prev) => {
      if (!ready && s.D) start();
      if (KEYS.some((k) => s[k] !== prev[k])) sync();
      else if (s.detent !== prev.detent) callout();
      if (s.threeD !== prev.threeD) map.easeTo({ pitch: s.threeD ? 58 : 0, bearing: s.threeD ? -18 : 0, zoom: s.threeD ? Math.max(map.getZoom(), 15.6) : map.getZoom(), duration: 900 });
      if (s.D?.todo && s.D.todo !== prev.D?.todo) (map.getSource('todo') as maplibregl.GeoJSONSource | undefined)?.setData(s.D.todo as any);
    });

    // hover outline on buildings (mouse only)
    map.on('mousemove', (e) => {
      if (!ready || map.getZoom() < 15 || matchMedia('(hover: none)').matches) return;
      const b = hoverAt(map, useApp.getState().model, [e.lngLat.lng, e.lngLat.lat]);
      map.getCanvas().style.cursor = b ? 'pointer' : '';
    });
    map.on('mouseout', () => { if (ready) hoverAt(map, null, null); });

    map.on('click', (e) => {
      const s = useApp.getState();
      if (!ready) return;
      if (s.view === 'bordes') {
        const t = map.queryRenderedFeatures(e.point, { layers: ['tri-pt'] })[0];
        if (t) { s.setBorder({ kind: 'tri', i: t.properties!.i }); ev.current.onBorder(); return; }
        const f = map.queryRenderedFeatures(e.point, { layers: ['b-pt'] })[0];
        if (f) { s.setBorder({ kind: 'point', p: f.properties! }); ev.current.onBorder(); }
        return;
      }
      useApp.setState({ example: false });
      s.select([e.lngLat.lng, e.lngLat.lat], 'tap');
      ev.current.onSelect('tap');
    });
    geo.on('geolocate', (e: any) => {
      const s = useApp.getState();
      if (!ready || s.view === 'bordes') return;
      useApp.setState({ example: false });
      s.select([e.coords.longitude, e.coords.latitude], 'geo');
      ev.current.onSelect('geo');
    });
    geo.on('error', () => ev.current.onGeoError());

    return () => { unsub(); map.remove(); mapRef.current = null; mapRef.geo = null; };
  }, []);

  return <div id="map" ref={el}>{children}</div>;
}
