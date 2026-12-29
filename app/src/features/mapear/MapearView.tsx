import { inPoly } from '../../domain/geometry';
import type { LngLat } from '../../domain/types';
import { mapRef } from '../../map/mapRef';
import { needTodo } from '../../data/later';
import { useApp } from '../../state/store';
import { feedback, hideSheet, showMap } from '../../ui/feedback';
import { Ext } from '../../ui/Ext';
import { BuildingCard } from './BuildingCard';
import { MappingProgress, mappingDate, mappingPercent, NewBuildings, StreetsToMap } from './Mapping';

const RED = { color: 'var(--alert)', fontWeight: 600 }, AMBER = { color: 'var(--warn)', fontWeight: 600 };

export function MapearView() {
  const { D, cur } = useApp();
  const M = D?.mapping;
  const pickStreet = (s: any) => { mapRef.current?.flyTo({ center: [s.lon, s.lat], zoom: 16.4 }); hideSheet(); showMap(); };
  const pickNew = async (n: any) => {
    if (!D) return;
    await needTodo();   // the new buildings are in the list of those without floors
    const D2 = useApp.getState().D ?? D;
    // select the building itself: a point inside its outline, so its card shows
    let p: LngLat = [n.lon, n.lat];
    const f = [...(D2.todo ? D2.todo.features : []), ...D2.osm.features].find((f) => f.properties.id === n.id);
    if (f && !inPoly(p, f.geometry)) {
      const r = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
      const q: LngLat = [r.reduce((a, v) => a + v[0], 0) / r.length, r.reduce((a, v) => a + v[1], 0) / r.length];
      if (inPoly(q, f.geometry)) p = q;
    }
    useApp.setState({ example: false });
    useApp.getState().select(p, 'link');
    mapRef.current?.flyTo({ center: p, zoom: 17.5 });
    setTimeout(() => feedback(document.getElementById('mbld'), true));
  };
  return (
    <>
      <p className="intro">Para saber qué edificios altos hay junto a un lote necesitamos su número de pisos, y en OpenStreetMap solo lo tiene <b id="mp-pc">{D ? mappingPercent(D) : '—'}</b> de los edificios de estos tres distritos. Los satélites abiertos no sirven: subestiman las torres y no ven las construidas después de 2020. Contarlos a pie es la forma más fiable.</p>
      <div className="card"><h3>Avance por distrito</h3><div id="mp-prog">{D ? <MappingProgress D={D} /> : null}</div><p className="soft" style={{ margin: '8px 0 0' }} id="mp-date">{D ? mappingDate(D) : ''}</p></div>
      <div id="mbld" aria-live="polite">{cur ? <BuildingCard c={cur} /> : <div className="empty"><b>Toca un edificio</b>Te decimos si ya tiene pisos en OpenStreetMap.</div>}</div>
      <div className="card"><h3>Cómo ayudar</h3><ol className="steps">
        <li><b>Desde tu casa, con fotos de la calle.</b> Casi todos los edificios tienen una foto cercana en Mapillary, un archivo abierto de fotos de calles. Toca un edificio en el mapa, usa “Contar los pisos en la foto de la calle”, cuenta y luego “Agregar pisos en OpenStreetMap”: el editor se abre con la misma foto al costado.</li>
        <li><b>En la calle, con StreetComplete.</b> App gratuita para Android y iPhone: al pasar junto a un edificio te pregunta “¿Cuántos pisos tiene?” y guarda la respuesta en OpenStreetMap. Necesitas una cuenta de OpenStreetMap, también gratuita. <Ext href="https://streetcomplete.app/">streetcomplete.app</Ext></li>
        <li><b>Desde aquí, si ya contaste los pisos.</b> Toca un edificio en el mapa y usa “Agregar pisos en OpenStreetMap”: se abre el editor con ese edificio elegido. Escribe el número en “Niveles” y guarda.</li>
        <li><b>Sin editar.</b> Deja una nota en OpenStreetMap en ese punto (“Este edificio tiene 12 pisos sobre el suelo”) y un voluntario la incorpora. OpenStreetMap puede pedirte iniciar sesión.</li></ol></div>
      <div className="card"><h3>Cómo contar</h3><ol className="steps">
        <li>Cuenta los pisos sobre el suelo, incluida la planta baja. No cuentes sótanos ni el cuarto de máquinas o la caseta de la azotea.</li>
        <li>Cuenta solo lo que ves en el lugar o en las fotos de Mapillary, que sí se pueden usar para OpenStreetMap. No copies de Google Street View, de anuncios de inmobiliarias ni de este mapa: sus licencias no lo permiten.</li>
        <li>Si la foto es antigua o el edificio está tapado (árboles, otro edificio), cuéntalo mejor en el lugar.</li>
        <li>Si el edificio está en obra, anota los pisos solo cuando la estructura esté terminada.</li></ol></div>
      <div className="card"><h3>Calles con más edificios por contar</h3><p className="soft">Toca una calle para verla. En el mapa, contorno <span style={RED}>rojo</span>: prioridad alta (edificio grande o probablemente alto); <span style={AMBER}>ámbar</span>: prioridad media; gris: el resto. Los de contorno negro ya tienen pisos.</p>
        <ul className="list" id="mp-st">{D ? <StreetsToMap D={D} onPick={pickStreet} /> : null}</ul>
        <p className="soft" style={{ margin: '8px 0 0' }}>La prioridad usa una estimación satelital de 2020 (3D-GloBFP). En la vista 3D mostramos en tono pálido otra más reciente, de 2023 (Google Open Buildings), mientras falte el conteo. Ninguna se carga en OpenStreetMap: las dos subestiman los edificios altos.</p></div>
      {M && (M.nuevos || []).length ? (
        <div className="card" id="mp-nw-card"><h3>Posibles edificios nuevos</h3><p className="soft">Comparamos fotos satelitales de abril de 2022 y abril de 2026. <span style={RED}>●</span> Apareció una sombra nueva: probablemente una torre alta. <span style={RED}>○</span> Algo cambió mucho: una obra, una demolición o un techo nuevo, de cualquier altura. Toca uno para verlo y, si pasas por ahí, cuenta sus pisos.</p>
          <ul className="list" id="mp-nw"><NewBuildings D={D!} onPick={pickNew} /></ul>
          <p className="soft" style={{ margin: '8px 0 0' }}>Las fotos son de Sentinel-2 (10 m por píxel): bastan para ver dónde se construyó algo grande, no para saber cuántos pisos tiene. Se escapan los edificios de unos 10 pisos o menos y puede haber falsas alarmas. Contiene datos modificados de Copernicus Sentinel 2022 y 2026.</p></div>
      ) : null}
    </>
  );
}
