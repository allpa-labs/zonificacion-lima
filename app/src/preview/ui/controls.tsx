// Shared parts. They hold no city logic: text and values come in, choices go out.
import type { ComponentType, ReactNode } from 'react';

/** The questions the page answers, one at a time. */
export function Tabs<T extends string>({ label, value, tabs, onChange }: { label: string; value: T; tabs: { id: T; name: string; icon: ComponentType }[]; onChange: (v: T) => void }) {
  const at = tabs.findIndex((t) => t.id === value);
  return <div className="tabs" role="tablist" aria-label={label} style={{ '--at': at, '--n': tabs.length } as React.CSSProperties}
    onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return; const i = (at + d + tabs.length) % tabs.length; onChange(tabs[i].id); (e.currentTarget.children[i] as HTMLElement).focus(); }}>
    {tabs.map(({ id, name, icon: Icon }) => <button key={id} role="tab" aria-selected={id === value} tabIndex={id === value ? 0 : -1} onClick={() => onChange(id)}><Icon />{name}</button>)}
  </div>;
}

/** The answer in one figure, with the sentence that completes it. */
export function Headline({ value, children }: { value: string; children: ReactNode }) {
  return <p className="headline"><strong>{value}</strong><span>{children}</span></p>;
}

export function Stats({ rows }: { rows: [string, ReactNode][] }) {
  return <dl className="stats">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

export interface Part { name: string; colour: string; value: string; share?: number }
export function Legend({ items, inline }: { items: Part[]; inline?: boolean }) {
  return <ul className={inline ? 'legend inline' : 'legend'}>{items.map((i) => <li key={i.name}><i style={{ background: i.colour }} />{i.name}<b>{i.value}</b></li>)}</ul>;
}
/** A whole split into its parts. The legend under it carries the names and numbers. */
export function Split({ items }: { items: Part[] }) {
  return <div className="split" aria-hidden="true">{items.map((i) => <i key={i.name} style={{ flexGrow: i.share, background: i.colour }} />)}</div>;
}

/** Things in order, each with its weight as a line. Choosing one takes you there. */
export function Ranking({ rows }: { rows: { name: string; value: number; text: string; onClick: () => void }[] }) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return <ol className="ranking">{rows.map((r) => <li key={r.name}><button onClick={r.onClick}><span>{r.name}</span><b>{r.text}</b><i style={{ width: `${(100 * r.value) / top}%` }} /></button></li>)}</ol>;
}

/** One of two or three ways to see the same thing. */
export function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string; icon: ComponentType }[]; onChange: (v: T) => void }) {
  return <div className="switch" role="group" aria-label={label} style={{ '--at': options.findIndex((o) => o.id === value), '--n': options.length } as React.CSSProperties}>
    {options.map(({ id, name, icon: Icon }) => <button key={id} aria-pressed={id === value} onClick={() => onChange(id)}><Icon />{name}</button>)}
  </div>;
}
