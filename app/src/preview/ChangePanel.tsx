// One published change of zoning: what it says, what we could not read, and where to look next.
import { changeName, whenText, type Change } from './changes.ts';
import { Actions, Headline } from './ui/controls.tsx';
import { CloseIcon, LinkIcon, ModelIcon, RuleIcon, SheetIcon } from './ui/icons.tsx';
import { floorsText, type Rule } from './words.ts';

export function ChangePanel({ c, rule, onExample, onRule, onLink, onClose }: { c: Change; /** the rule in force there now */ rule: Rule; onExample: () => void; onRule: () => void; onLink: () => void; onClose: () => void }) {
  const n = c.note, links = [c.url && ['Ordenanza', c.url], n?.oficial && ['El Peruano', n.oficial], ...(n?.prensa ?? []).map((p) => [p.medio, p.url])].filter(Boolean) as [string, string][];
  return <>
    <div className="top"><h2>Cambio de zonificación, {whenText(c)}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    <div className="titled"><Headline value={changeName(c)}>{c.near && !c.note ? `${c.near}, ` : ''}{c.district}{c.rings.length > 1 ? `, ${c.rings.length} manzanas o partes de manzana` : ''}</Headline></div>
    {n ? <><ul className="says">{n.dice.map((t) => <li key={t}>{t}</li>)}</ul>{n.falta && <p className="unsure"><b>Lo que no sabemos.</b> {n.falta}</p>}</>
      : <p>{rule?.tb ? `Hoy la regla en este punto es ${floorsText(rule.tb)} en un lote común.` : 'Hoy la regla en este punto no fija un número de pisos.'} {c.from ? 'No tenemos la altura que permitía antes.' : 'No hemos leído el detalle de esta ordenanza.'}</p>}
    <p className="sources">Ordenanza {c.num}-MML{links.length ? ': ' : ''}{links.map(([name, url], i) => <span key={url}>{i ? ', ' : ''}<a href={url} target="_blank" rel="noopener">{name === 'Ordenanza' ? 'texto' : name}</a></span>)}</p>
    <Actions items={[!!n?.ejemplo && { name: `Ver un ejemplo de ${n.ejemplo.pisos} pisos`, icon: ModelIcon, onClick: onExample }, !n?.ejemplo && !!rule && { name: 'Probar otra regla aquí', icon: RuleIcon, onClick: onRule }, { name: 'Todos los cambios', icon: SheetIcon, href: './cambios.html' }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
  </>;
}
