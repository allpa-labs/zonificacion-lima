// Start from your own street. Same forgiving search as the live map; its data loads the first time the box is used.
import { useRef, useState } from 'react';
import { indexFC } from '../../domain/dataset';
import { addrFind, buildStreetIndex, findStreets, NOPE, splitNum, type Street } from '../../domain/search';
import type { Dataset } from '../../domain/types';
import type { StreetData } from '../../city/source.ts';
import { COVERED } from '../../city/lima.ts';
import { SearchIcon } from './icons.tsx';

export interface Found { name: string; lng: number; lat: number; /** the exact house, not just the street */ house: boolean }
interface Row { name: string; detail: string; go: () => Found; note?: string }

export function Search({ load, places, value, onFound }: { load: () => Promise<StreetData>; places: { n: string; d: string; at: [number, number] }[]; value: string; onFound: (f: Found, note?: string) => void }) {
  const [text, setText] = useState<string | null>(null), [at, setAt] = useState(0), [data, setData] = useState<{ D: Dataset; streets: Street[] } | null>(null), [failed, setFailed] = useState(false), box = useRef<HTMLInputElement>(null);
  const open = text !== null, asking = useRef(false);
  const start = () => { setText(''); setAt(0); if (data || asking.current) return; asking.current = true; setFailed(false); load().then((d) => { indexFC(d.districts); const D = d as Dataset; setData({ D, streets: buildStreetIndex(D) }); }).catch(() => setFailed(true)).finally(() => { asking.current = false; }); };
  const typed = open && text!.trim().length > 0, num = typed ? splitNum(text!).num : null;
  const flat = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim(), towns: Row[] = !typed || flat(text!).length < 4 ? [] : COVERED.filter((d) => flat(d).startsWith(flat(text!))).map((d) => { const p = places.find((k) => k.d === d)!; return { name: d, detail: 'Distrito', go: () => ({ name: d, lng: p.at[0], lat: p.at[1], house: false }) }; });
  const rows: Row[] = !open ? [] : !typed ? places.map((p) => ({ name: p.n, detail: p.d, go: () => ({ name: p.n, lng: p.at[0], lat: p.at[1], house: false }) }))
    : !data ? towns : [...towns, ...(findStreets(data.streets, data.D, text!) ?? []).slice(0, 6 - towns.length).map((s) => {
      const near = num ? addrFind(data.D, s, +num) : null, /** three blocks away is another place, not this one */ house = near && Math.abs(near.n - +num!) <= 300 ? near : null, exact = !!house && house.n === +num!;
      return { name: `${s.n}${exact ? ` ${num}` : ''}`, detail: num && !exact ? `${s.d}. ${house ? `El más cercano es el ${house.n}` : 'No tenemos ese número'}` : s.d, note: num && !exact ? (house ? `No tenemos el ${num}. Este es el ${house.n}, el más cercano. Toca tu edificio.` : `No tenemos el ${num}. Toca tu edificio.`) : num ? undefined : 'Toca tu edificio.',
        go: () => house ? { name: `${s.n} ${house.n}`, lng: house.p[0], lat: house.p[1], house: exact } : { name: s.n, lng: (s.b[0][0] + s.b[1][0]) / 2, lat: (s.b[0][1] + s.b[1][1]) / 2, house: false } };
    })];
  const choose = (r?: Row) => { if (!r) return; onFound(r.go(), r.note); setText(null); box.current?.blur(); };
  return <div className="search" data-open={open} role="search">
    <label><SearchIcon /><input ref={box} type="text" role="combobox" aria-label="Busca tu calle y número" aria-expanded={open} aria-controls="found" aria-activedescendant={rows.length ? `found-${at}` : undefined} autoComplete="off" spellCheck={false}
      placeholder={open ? 'Tu calle y número' : value} value={text ?? value} onFocus={start} onBlur={() => setText(null)} onChange={(e) => { setText(e.target.value); setAt(0); }}
      onKeyDown={(e) => { if (e.key === 'ArrowDown') { e.preventDefault(); setAt(Math.min(rows.length - 1, at + 1)); } else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(Math.max(0, at - 1)); } else if (e.key === 'Enter') choose(rows[at]); else if (e.key === 'Escape') box.current?.blur(); }} /></label>
    {open && <div className="found" onPointerDown={(e) => e.preventDefault()}>
      {!typed && <p>O empieza por un lugar</p>}
      <ul id="found" role="listbox" aria-label="Resultados">{rows.map((r, i) => <li key={r.name + r.detail} id={`found-${i}`} role="option" aria-selected={i === at} onPointerEnter={() => setAt(i)} onClick={() => choose(r)}>{r.name}<span>{r.detail}</span></li>)}</ul>
      {typed && !rows.length && <p role="status">{failed ? 'No se pudo cargar la lista de calles. Inténtalo otra vez.' : data ? NOPE : 'Buscando…'}</p>}
    </div>}
  </div>;
}
