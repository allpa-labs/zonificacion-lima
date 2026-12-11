// "Does this building have floors in OpenStreetMap?" card of the Colaborar tab (old bldHTML + photoHTML).
import type { Ctx } from '../../domain/engine';
import type { BldHit } from '../../domain/dataset';
import { Ext } from '../../ui/Ext';
import { editURL, noteURL, photoURL, waybackURL } from '../../ui/links';

const MES = ['ene.', 'feb.', 'mar.', 'abr.', 'may.', 'jun.', 'jul.', 'ago.', 'set.', 'oct.', 'nov.', 'dic.'];
const mtTxt = (mt?: string) => { const [y, m] = String(mt || '').split('-'); return y && m ? `${MES[+m - 1]} ${y}` : ''; };
const NWT: Record<string, string> = {
  s: 'Las fotos satelitales muestran una sombra nueva desde 2022: probablemente es una torre nueva.',
  c: 'Las fotos satelitales muestran un cambio grande aquí desde 2022 (obra, demolición o techo nuevo).',
};

function Photo({ b, verify }: { b: BldHit; verify: boolean }) {
  if (!b.mp) return <p className="soft" style={{ margin: '10px 0 0' }}>No hay foto de la calle cerca de este edificio: hay que contarlo en el lugar.</p>;
  const y = +String(b.mt).slice(0, 4), old = y && y < 2022;
  return (
    <>
      <p style={{ margin: '10px 0 0' }}><Ext className="btn" href={photoURL(b.mp, b.mx)}>{verify ? 'Verificar con la foto de la calle' : 'Contar los pisos en la foto de la calle'}</Ext></p>
      <p className="soft" style={{ margin: '6px 0 0' }}>Foto de Mapillary de {mtTxt(b.mt)}.{old ? ' Es antigua: si el edificio parece distinto o en obra, mejor cuéntalo en el lugar.' : ''} Si no ves el edificio, gira la foto o avanza por la calle dentro de ella.</p>
    </>
  );
}

export function BuildingCard({ c }: { c: Ctx }) {
  const b = c.bld, st = c.street ? ` · ${c.street}` : '';
  if (!b)
    return (
      <div className="card">
        <h3>No hay un edificio de OpenStreetMap en este punto</h3>
        <p style={{ margin: 0 }}>Toca dentro del contorno de un edificio. Si falta uno en el mapa, puedes <Ext href={noteURL(c.p)}>dejar una nota en OpenStreetMap</Ext>.</p>
      </div>
    );
  if (b.lv)
    return (
      <div className="card">
        <h3>{b.lv} pisos en OpenStreetMap</h3>
        <p style={{ margin: 0 }}>{c.d || ''}{st}. Si el número está mal, corrígelo en el <Ext href={editURL(b.id, b.mp)}>editor de OpenStreetMap</Ext> o deja una <Ext href={noteURL(c.p)}>nota</Ext>.</p>
        <Photo b={b} verify />
      </div>
    );
  return (
    <div className={`card verdict ${b.pr === 1 ? 'bad' : b.pr === 2 ? 'warn' : ''}`}>
      <h3>Este edificio no tiene pisos en OpenStreetMap</h3>
      <p style={{ margin: 0 }}>{c.d || ''}{st}{b.pr === 1 ? '. Prioridad alta: es grande o probablemente alto.' : b.pr === 2 ? '. Prioridad media.' : '.'}{b.nw ? ' ' + NWT[b.nw] : ''}</p>
      <Photo b={b} verify={false} />
      <p style={{ margin: '10px 0 0' }}><Ext className="btn" href={editURL(b.id, b.mp)}>Agregar pisos en OpenStreetMap</Ext></p>
      <p className="soft" style={{ margin: '8px 0 0' }}>Se abre el editor con este edificio elegido{b.mp ? ' y la misma foto al costado' : ''}: escribe los pisos en “Niveles” y guarda (necesitas una cuenta gratuita). ¿Sin cuenta? <Ext href={noteURL(c.p)}>Deja una nota</Ext>.</p>
      <p className="soft" style={{ margin: '6px 0 0' }}><Ext href={waybackURL(c.p)}>Ver fotos satelitales de años anteriores</Ext> (Esri Wayback) para saber desde cuándo está. Sirven para mirar, no para contar pisos.</p>
    </div>
  );
}
