// The zoning changes as one list the pages read and one feed anybody can follow. Run it after data.json changes:
//   npm run cambios      data.json + data/cambios_notas.json -> app/public/data/cambios.json and cambios.xml
// The metropolitan layer has one polygon per block, so equal changes of one ordinance in one district are one entry.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { toMetres } from '../src/city/grid.ts';
import { shortName } from '../src/city/names.ts';
import type { Change, ChangeNote } from '../src/preview/changes.ts';

/** Where the site is published. Feeds need whole addresses. */
export const SITE = 'https://allpa-labs.github.io/zonificacion-lima/';
type Ring = [number, number][];
const inside = (r: Ring, [x, y]: [number, number]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const middle = (r: Ring): [number, number] => { const n = r.length; return [r.reduce((a, p) => a + p[0], 0) / n, r.reduce((a, p) => a + p[1], 0) / n]; };
const slug = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const outer = (g: any): Ring[] => (g.type === 'Polygon' ? [g.coordinates[0]] : g.coordinates.map((p: any) => p[0]));

/** `before` keeps the day each change was first listed, which is what a feed reader sorts by. */
export function changesOf(data: any, notes: Record<string, ChangeNote>, before: Change[], today: string, /** the named street closest to a point */ street: (at: [number, number]) => string | null = () => null): Change[] {
  const out = new Map<string, Change>(), seen = new Map(before.map((c) => [c.id, c.seen]));
  for (const f of data.changes.features) {
    const p = f.properties, num = /\d{3,5}/.exec(p.ord)![0], kind = /^(\S+) → (\S+)$/.exec(p.txt);
    if (kind && kind[1] === kind[2]) continue;   // the same code on both sides: nothing a reader could see
    for (const ring of outer(f.geometry)) {
      const at = middle(ring), d = data.districts.features.find((q: any) => outer(q.geometry).some((r) => inside(r, at))), where = d ? Object.values(d.properties).find((v) => typeof v === 'string') as string : '';
      const id = [num, ...(kind ? [slug(kind[1]), slug(kind[2])] : []), slug(where)].join('-'), was = out.get(id);
      const open = ring.slice(0, -1).map(([x, y]) => [+x.toFixed(6), +y.toFixed(6)] as [number, number]);
      if (was) was.rings.push(open);
      else out.set(id, { id, num, year: +p.yr, district: where, ...(kind ? { from: kind[1], to: kind[2] } : { what: p.txt }), rings: [open], ...(p.url ? { url: p.url } : {}), ...(notes[num] ? { note: notes[num] } : {}), seen: seen.get(id) ?? today });
    }
  }
  for (const c of out.values()) { const n = street(middle(c.rings[0])); if (n) c.near = n; }
  const day = (c: Change) => c.note?.publicada ?? `${c.year}`;
  return [...out.values()].sort((a, b) => day(b).slice(0, 4).localeCompare(day(a).slice(0, 4)) || +b.num - +a.num || b.rings.length - a.rings.length || a.id.localeCompare(b.id));
}

const xml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function feedOf(list: Change[], names: Record<string, string>): string {
  const last = list.reduce((a, c) => (c.seen > a ? c.seen : a), '2024-01-01'), low = (z: string) => z === 'E' ? 'educación' : names[z] ? names[z][0].toLowerCase() + names[z].slice(1) : z;
  const entry = (c: Change) => {
    const title = `${c.near ? `${c.near}, ` : ''}${c.district}: ${c.note?.titulo ?? (c.from ? `de ${low(c.from)} a ${low(c.to!)}` : c.what!.toLowerCase())}`, link = `${SITE}modelo.html?cambio=${c.id}`;
    const text = [`Ordenanza ${c.num}-MML, ${c.year}.`, c.rings.length > 1 ? `Cambia ${c.rings.length} manzanas o partes de manzana.` : '', ...(c.note?.dice ?? []), c.note?.falta ?? ''].filter(Boolean).join(' ');
    return `  <entry>\n    <title>${xml(title)}</title>\n    <id>${xml(link)}</id>\n    <link href="${xml(link)}"/>\n    <updated>${c.seen}T12:00:00Z</updated>\n    <summary>${xml(text)}</summary>\n  </entry>`;
  };
  return `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="es">\n  <title>Alto: cambios de zonificación</title>\n  <subtitle>San Isidro, Jesús María, Magdalena del Mar y sus bordes</subtitle>\n  <id>${SITE}cambios.html</id>\n  <link href="${SITE}cambios.html"/>\n  <link rel="self" href="${SITE}data/cambios.xml"/>\n  <author><name>Cuántos pisos</name></author>\n  <updated>${last}T12:00:00Z</updated>\n${list.map(entry).join('\n')}\n</feed>\n`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const at = (p: string) => new URL(p, import.meta.url), read = (p: string) => JSON.parse(readFileSync(at(p), 'utf8')), to = at('../public/data/cambios.json');
  const ix = read('../public/data/city/index.json'), tile = (i: number, j: number) => { const f = at(`../public/data/city/t/${i}_${j}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
  const street = ([lng, lat]: [number, number]) => {
    const [x, y] = toMetres(ix, lng, lat), i = Math.floor(x / ix.size), j = Math.floor(y / ix.size); let best: string | null = null, d = 200;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const s of tile(i + a, j + b)?.r ?? []) if (s.n && !['service', 'footway', 'steps', 'cycleway', 'pedestrian'].includes(s.c)) for (let k = 0; k + 3 < s.p.length; k += 2) {
      const p = (n: number) => s.p[n] / 10 + (n % 2 ? j + b : i + a) * ix.size, dx = p(k + 2) - p(k), dy = p(k + 3) - p(k + 1), t = Math.max(0, Math.min(1, ((x - p(k)) * dx + (y - p(k + 1)) * dy) / (dx * dx + dy * dy || 1))), l = Math.hypot(x - p(k) - dx * t, y - p(k + 1) - dy * t); if (l < d) { d = l; best = s.n; }
    }
    return best && shortName(best);
  };
  const list = changesOf(read('../public/data/data.json'), read('../../data/cambios_notas.json'), existsSync(to) ? JSON.parse(readFileSync(to, 'utf8')) : [], new Date().toISOString().slice(0, 10), street);
  writeFileSync(to, JSON.stringify(list)); writeFileSync(at('../public/data/cambios.xml'), feedOf(list, read('../public/data/rules.json').zone_names));
  console.log(list.length, 'changes');
}
