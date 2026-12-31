// One published change of zoning: what it says, what we could not read, and where to look next.
import { changeName, whenText, type Change } from './changes.ts';
import { Actions, Headline } from './ui/controls.tsx';
import { CloseIcon, LinkIcon, ModelIcon, RuleIcon, SheetIcon } from './ui/icons.tsx';
import { quiet } from './law.ts';
import { floorsText, type Rule } from './words.ts';

export function ChangePanel({ c, rules, onExample, onRule, onLink, onClose }: { c: Change; /** the rule in force now on each of its blocks */ rules: Rule[]; onExample: () => void; onRule: () => void; onLink: () => void; onClose: () => void }) {
  const known = rules.filter((r) => r), floors = [...new Set(known.flatMap((r) => (r!.tb ? [r!.tb] : [])))].sort((a, b) => a - b), silent = quiet(known.find((r) => !r!.tb) ?? null, { district: c.district }), guessed = known.some((r) => r!.e && r!.tb);
  const n = c.note, links = [c.url && ['Ordenanza', c.url], n?.oficial && ['El Peruano', n.oficial], ...(n?.prensa ?? []).map((p) => [p.medio, p.url])].filter(Boolean) as [string, string][];
  return <>
    <div className="top"><h2>Cambio de zonificación, {whenText(c)}</h2><button className="round" aria-label="Volver al barrio" onClick={onClose}><CloseIcon /></button></div>
    <div className="titled"><Headline value={changeName(c)}>{c.near && c.from ? `${c.near}, ` : ''}{c.district}{c.rings.length > 1 ? `, ${c.rings.length} manzanas o partes de manzana` : ''}</Headline></div>
    {n ? <><ul className="says">{n.dice.map((t) => <li key={t}>{t}</li>)}</ul>{n.falta && <p className="unsure"><b>Lo que no sabemos.</b> {n.falta}</p>}</>
      : <p>{floors.length ? `Hoy la regla aquí es ${floors.length > 1 ? `de ${floors[0]} a ${floors.at(-1)} pisos, según la manzana` : floorsText(floors[0])}, en un lote típico${guessed ? ', según nuestro estimado' : ''}.` : `${silent.value}. ${silent.says}.`} {c.from ? 'No tenemos la altura que permitía antes.' : 'No hemos leído esta ordenanza: esa cifra puede ser la anterior al cambio.'}</p>}
    <p>La Municipalidad de Lima aprobó este cambio. {n?.postura ?? `No sabemos qué opinó la Municipalidad de ${c.district}.`}</p>
    <p className="sources">Ordenanza {c.num}-MML{links.length ? ': ' : ''}{links.map(([name, url], i) => <span key={url}>{i ? ', ' : ''}<a href={url} target="_blank" rel="noopener">{name === 'Ordenanza' ? 'texto' : name}</a></span>)}</p>
    <Actions items={[!!n?.ejemplo && { name: `Ver un ejemplo de ${n.ejemplo.pisos} pisos`, icon: ModelIcon, onClick: onExample }, !n?.ejemplo && !!known.length && { name: 'Probar otra regla aquí', icon: RuleIcon, onClick: onRule }, { name: 'Otros cambios que conocemos', icon: SheetIcon, href: './cambios.html' }, { name: 'Copiar enlace', icon: LinkIcon, onClick: onLink }]} />
  </>;
}
