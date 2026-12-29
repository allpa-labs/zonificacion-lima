// What the page shows when the 3D model cannot be drawn: an old browser or device, or something that broke on the way.
import { Component, type ReactNode } from 'react';

/** The whole page, in place of the model. `why` says whether the device cannot draw 3D or something else went wrong. */
export function Unavailable({ why }: { why: 'device' | 'error' }) {
  return <div className="unavailable" role="alert">
    <div>
      <h1>Alto</h1>
      {why === 'device' ? <>
        <h2>Este equipo no puede mostrar el modelo 3D</h2>
        <p>Tu navegador o tu dispositivo no permite dibujar el barrio en 3D. En el mapa puedes ver cuántos pisos permite la zona en tu calle.</p>
        <p>Si quieres probar otra vez, usa una versión reciente de Chrome, Safari, Edge o Firefox.</p>
      </> : <>
        <h2>Algo falló al mostrar el modelo 3D</h2>
        <p>Recarga la página para intentarlo otra vez. Si sigue sin funcionar, en el mapa puedes ver cuántos pisos permite la zona en tu calle.</p>
      </>}
      <div className="ways"><a className="go" href="./">Ir al mapa</a>{why === 'error' && <button className="again" onClick={() => location.reload()}>Recargar la página</button>}</div>
    </div>
  </div>;
}

/** Catches anything that breaks while the page is drawn, so the reader never gets a blank page. */
export class Catch extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  componentDidCatch(e: unknown) { console.error(e); }
  render() { return this.state.broken ? <Unavailable why="error" /> : this.props.children; }
}
