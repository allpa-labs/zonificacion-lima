// Shared controls. They hold no city logic: text and values come in, choices go out.
import type { ComponentType, ReactNode } from 'react';
import { ChevronIcon } from './icons.tsx';

/** The main choice on the screen: one of two or three. */
export function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return <div className="segmented" role="group" aria-label={label}>
    <span className="thumb" style={{ width: `calc((100% - 8px) / ${options.length})`, transform: `translateX(${options.findIndex(([v]) => v === value) * 100}%)` }} />
    {options.map(([v, name]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{name}</button>)}
  </div>;
}

export function Slider({ label, text, icon, value, min, max, step = 1, onChange }: { label: string; text?: string; icon?: ReactNode; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return <label className="slider">{icon}
    <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={step} value={value} style={{ '--at': (value - min) / (max - min) } as React.CSSProperties} onChange={(e) => onChange(+e.target.value)} />
    {text && <output>{text}</output>}
  </label>;
}

export function Picker({ label, value, options, onChange }: { label: string; value: number; options: string[]; onChange: (i: number) => void }) {
  return <label className="picker"><span>{label}</span>
    <select value={value} onChange={(e) => onChange(+e.target.value)}>{options.map((o, i) => <option key={o} value={i}>{o}</option>)}</select><ChevronIcon />
  </label>;
}

/** The answer in one figure, with the sentence that completes it. */
export function Headline({ value, children }: { value: string; children: ReactNode }) {
  return <p className="headline"><strong>{value}</strong><span>{children}</span></p>;
}

export function Stats({ rows }: { rows: [string, string][] }) {
  return <dl className="stats">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export function Legend({ items, inline }: { items: { name: string; colour: string; value?: string }[]; inline?: boolean }) {
  return <ul className={inline ? 'legend inline' : 'legend'}>{items.map((i) => <li key={i.name}><i style={{ background: i.colour }} />{i.name}{i.value && <b>{i.value}</b>}</li>)}</ul>;
}

/** One analysis: closed it is a row, open it explains what the model shows. */
export function LensRow({ icon: Icon, name, open, onToggle, children }: { icon: ComponentType; name: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return <li className="lens" data-open={open}>
    <button aria-expanded={open} onClick={onToggle}><span className="tile"><Icon /></span>{name}<ChevronIcon /></button>
    <div className="fold" inert={!open}><div>{children}</div></div>
  </li>;
}
