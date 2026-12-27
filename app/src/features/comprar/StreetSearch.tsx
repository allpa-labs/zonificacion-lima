// The street box of the Comprar tab: suggestions with keyboard support, then a house number or a stretch to tap.
import { useMemo, useState } from 'react';
import { addrFind, buildStreetIndex, findStreets, NOPE, splitNum, suggestionParts, type Street } from '../../domain/search';
import { mapRef } from '../../map/mapRef';
import { useApp } from '../../state/store';
import { feedback, hideSheet, phone, sheetMsg, showMap } from '../../ui/feedback';

export function StreetSearch({ onPicked }: { onPicked: () => void }) {
  const D = useApp((s) => s.D);
  const index = useMemo(() => (D ? buildStreetIndex(D) : []), [D]);
  const [q, setQ] = useState(''), [list, setList] = useState<Street[]>([]), [open, setOpen] = useState(false), [sel, setSel] = useState(-1), [msg, setMsg] = useState('');
  const num = splitNum(q).num;

  const show = (text: string) => {
    if (!D) return;
    const r = findStreets(index, D, text);
    setList(r || []); setMsg(r && !r.length ? NOPE : ''); setSel(-1); setOpen(!!(r && r.length));
  };
  const close = () => { setOpen(false); setSel(-1); };
  function pick(it: Street, n: string | null) {
    const map = mapRef.current, s = useApp.getState();
    if (!D || !map) return;
    close(); setQ(`${it.n}${n ? ' ' + n : ''} — ${it.d}`); setMsg('');
    useApp.setState({ example: false }); s.clearSelection(); hideSheet();
    map.setFilter('st-hl', ['in', ['get', 'n'], ['literal', it.names]]);
    const ad = n ? addrFind(D, it, +n) : null;
    if (ad && ad.n === +n!) { // the building with that number in OpenStreetMap: select it
      map.flyTo({ center: ad.p, zoom: 18, duration: 900 }); s.select(ad.p, 'addr'); showMap(); onPicked(); return;
    }
    if (ad) {
      map.flyTo({ center: ad.p, zoom: 17.5, duration: 900 });
      s.setPrompt({ title: 'Ahora toca tu edificio en el mapa', text: `No tenemos el n.º ${n} de ${it.n}. Te llevamos al n.º ${ad.n}, el más cercano que conocemos en esa calle. Toca tu edificio para ver cuántos pisos permite la norma.` });
      showMap(); sheetMsg(`Te llevamos al n.º ${ad.n}, el más cercano al ${n}. Toca tu edificio.`); return;
    }
    map.fitBounds(it.b, { padding: { top: 50, bottom: 50, left: 40, right: 60 }, maxZoom: 17, duration: 900 });
    s.setPrompt({ title: 'Ahora toca tu lote en el mapa', text: `Marcamos ${it.n} en ${it.d}. Toca el lote del proyecto para ver cuántos pisos permite la norma.` });
    showMap(); sheetMsg(`Toca tu lote sobre ${it.n} (${it.d}).`);
  }

  return (
    <>
      <div className="qwrap">
        <input type="search" id="q" placeholder="Busca una calle, p. ej. av. Salaverry" autoComplete="off" autoCapitalize="off" spellCheck={false} role="combobox" aria-autocomplete="list"
          aria-expanded={open} aria-controls="sugg" aria-activedescendant={sel >= 0 ? 'sg' + sel : undefined} value={q}
          onChange={(e) => { setQ(e.target.value); show(e.target.value); }}
          onFocus={(e) => { if (phone()) setTimeout(() => e.target.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50); if (q && !/ — /.test(q)) show(q); }}
          onBlur={() => setTimeout(close, 150)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' && list.length) { e.preventDefault(); if (!open) show(q); setSel(Math.min(sel + 1, list.length - 1)); }
            else if (e.key === 'ArrowUp' && list.length) { e.preventDefault(); setSel(Math.max(sel - 1, 0)); }
            else if (e.key === 'Escape') close();
            else if (e.key === 'Enter') {
              e.preventDefault();
              const t = q.split(' — ')[0], r = D ? findStreets(index, D, t) : null;
              if (r && r.length) pick(list.length && open ? list[Math.max(sel, 0)] : r[0], splitNum(t).num); else if (r) setMsg(NOPE);
              if (phone()) (e.target as HTMLInputElement).blur();
            }
          }} />
        <ul className="sugg" id="sugg" role="listbox" aria-label="Calles" hidden={!open} onPointerDown={(e) => e.preventDefault()}>
          {list.map((it, i) => {
            const p = suggestionParts(it, num);
            return (
              <li key={i} role="option" id={'sg' + i} aria-selected={i === sel} ref={(li) => { if (li && i === sel) li.scrollIntoView({ block: 'nearest' }); }} onClick={() => pick(it, num)}>
                {p.name}<span className="s">{p.detail}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="qmsg" id="qmsg" role="status">{msg}</p>
    </>
  );
}
export { feedback };
