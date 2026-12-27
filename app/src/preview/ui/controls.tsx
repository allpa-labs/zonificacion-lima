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

/** Rows that point at something in the model. `on` is the one brought forward, from here or from the model; `kept` stays lit until it is clicked again. */
export interface Pointing { on: string | null; kept: string | null; onPoint: (id: string | null) => void; onKeep: (id: string) => void }
/** A mouse points by hovering and the keyboard by focus. A click or a tap keeps it. */
const pointer = (id: string, { onPoint, onKeep }: Pointing) => ({
  onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') onPoint(id); }, onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') onPoint(null); },
  onFocus: (e: React.FocusEvent) => { if (e.target.matches(':focus-visible')) onPoint(id); }, onBlur: () => onPoint(null), onClick: () => onKeep(id),
});
export interface Part { id: string; name: string; colour: string; value: string; share?: number }
export function Legend({ items, inline, ...point }: { items: Part[]; inline?: boolean } & Pointing) {
  return <ul className={inline ? 'legend inline' : 'legend'} data-some={items.some((i) => i.id === point.on)}>{items.map((i) => <li key={i.id} data-on={i.id === point.on}><button aria-pressed={i.id === point.kept} {...pointer(i.id, point)}><i style={{ background: i.colour }} />{i.name}<b>{i.value}</b></button></li>)}</ul>;
}
/** A whole split into its parts. The legend under it carries the names and numbers. */
export function Split({ items, ...point }: { items: Part[] } & Pointing) {
  return <div className="split" aria-hidden="true" data-some={items.some((i) => i.id === point.on)}>{items.map((i) => <i key={i.id} data-on={i.id === point.on} style={{ flexGrow: i.share, background: i.colour }} {...pointer(i.id, point)} />)}</div>;
}

/** Things in order, each with its weight as a line. Choosing one takes you there. */
export function Ranking({ rows, ...point }: { rows: { id: string; name: string; value: number; text: string; onClick: () => void }[] } & Pointing) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return <ol className="ranking" data-some={rows.some((r) => r.id === point.on)}>{rows.map((r) => <li key={r.id} data-on={r.id === point.on}><button {...pointer(r.id, point)} aria-pressed={r.id === point.kept} onClick={() => { point.onKeep(r.id); if (r.id !== point.kept) r.onClick(); }}><span>{r.name}</span><b>{r.text}</b><i style={{ width: `${(100 * r.value) / top}%` }} /></button></li>)}</ol>;
}

/** One of two or three ways to see the same thing. */
export function Switch<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { id: T; name: string; icon: ComponentType }[]; onChange: (v: T) => void }) {
  return <div className="switch" role="group" aria-label={label} style={{ '--at': options.findIndex((o) => o.id === value), '--n': options.length } as React.CSSProperties}>
    {options.map(({ id, name, icon: Icon }) => <button key={id} aria-pressed={id === value} onClick={() => onChange(id)}><Icon />{name}</button>)}
  </div>;
}

/** What can be done from here, one per line, quieter than the answer above. */
export interface Act { name: string; icon: ComponentType; onClick?: () => void; href?: string }
export function Actions({ items }: { items: (Act | false | null | undefined)[] }) {
  return <ul className="actions">{items.map((a) => a && <li key={a.name}>{a.href ? <a href={a.href}><a.icon />{a.name}</a> : <button onClick={a.onClick}><a.icon />{a.name}</button>}</li>)}</ul>;
}
/** What each colour of the model stands for, on one line or two. */
export function Key({ items }: { items: [string, string][] }) { return <ul className="key">{items.map(([colour, name]) => <li key={name}><i style={{ background: colour }} />{name}</li>)}</ul>; }
/** Two situations side by side, row by row. */
export function Compare({ heads, rows }: { heads: [string, string]; rows: [string, string, string][] }) {
  return <table className="compare"><thead><tr><td /><th scope="col">{heads[0]}</th><th scope="col">{heads[1]}</th></tr></thead><tbody>{rows.map(([k, a, b]) => <tr key={k}><th scope="row">{k}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table>;
}
