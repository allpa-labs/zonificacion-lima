// npm run eval             compares and writes RESULTADOS.md
// npm run eval -- --aceptar   also accepts today's outcomes as the baseline of the test
import { readFileSync, writeFileSync } from 'node:fs';
import { indexDataset } from '../src/domain/dataset.ts';
import { cambios, correr, cuenta, type Libro, type Prueba, type Tipo } from './puntuar.ts';

const at = (f: string) => new URL(f, import.meta.url), load = (f: string) => JSON.parse(readFileSync(at(f), 'utf8'));
const L: Libro = load('casos.json'), ps = correr(indexDataset(load('../public/data/data.json')), load('../public/data/rules.json'), L);
const TITULO: Record<Tipo, [string, string]> = {
  certificado: ['Certificados leídos directamente', 'La evidencia más fuerte: el documento de la municipalidad para ese lote.'],
  proyecto: ['Memorias de proyectos', 'Documentos de inmobiliarias, casi todos con el certificado citado. La altura y el ancho suelen ser cálculo del proyectista, no palabras del certificado.'],
  plano: ['Plano oficial de alturas', 'Lectura a ojo del plano del IMP. Comprueba que Alto copió bien el plano, no que un certificado diga lo mismo. Supone un lote que cumple el mínimo de su zona.'],
  norma: ['Tabla de la ordenanza', `${L.norma.documento}. Comprueba la regla, no un lote.`],
};
const orden: Tipo[] = ['certificado', 'proyecto', 'plano', 'norma'], cel = (s: string) => s.replace(/\|/g, '/');
const resumen = orden.map((t) => { const n = cuenta(ps.filter((p) => p.tipo === t)); return `| ${TITULO[t][0]} | ${n.coincide} | ${n.difiere} | ${n['sin dato']} | ${n['ubicación dudosa']} | ${n['no comparable']} |`; });
const tabla = (xs: Prueba[]) => ['| Lugar | Qué | Oficial | Alto | Resultado |', '|---|---|---|---|---|', ...xs.map((p) => `| ${cel(p.lugar)}${p.tipo === 'norma' ? '' : `, ${p.distrito}`} | ${p.que} | ${p.oficial} | ${cel(p.alto)} | ${p.estado === 'coincide' ? 'coincide' : `**${p.estado}**`} |`)];
const detalle = (t: Tipo) => L.casos.filter((c) => c.tipo === t && t !== 'plano').map((c) => `- **${c.lugar}.** ${c.documento}. Ubicación ${c.ubicacion}. ${[c.noComparable, c.nota].filter(Boolean).join(' ')} Fuente: ${c.fuente}`);
const md = ['# Alto frente a los documentos oficiales', '', 'Lo escribe `npm run eval`; no lo edites a mano. Cómo se lee: [README.md](README.md).', '', '| Evidencia | Coincide | Difiere | Alto no da el dato | Ubicación dudosa | No comparable |', '|---|---|---|---|---|---|', ...resumen, '',
  'Cada número cuenta una comprobación (zona, pisos, ancho o área libre), no un lote. No sumes las filas: prueban cosas distintas.', '',
  ...orden.flatMap((t) => [`## ${TITULO[t][0]}`, '', TITULO[t][1], '', ...tabla(ps.filter((p) => p.tipo === t)), '', ...detalle(t), ''])].join('\n').trimEnd() + '\n';
writeFileSync(at('RESULTADOS.md'), md);
if (process.argv.includes('--aceptar')) writeFileSync(at('linea-base.json'), JSON.stringify(Object.fromEntries(ps.map((p) => [p.id, p.estado])), null, 1) + '\n');
console.log(resumen.join('\n')); for (const p of ps) if (p.estado !== 'coincide') console.log(`${p.estado.padEnd(17)} ${p.lugar}, ${p.que}: oficial ${p.oficial}, Alto ${p.alto}`);
const ch = cambios(ps, load('linea-base.json')); console.log(ch.length ? `\nCambió frente a la línea base:\n${ch.join('\n')}` : '\nSin cambios frente a la línea base.');
