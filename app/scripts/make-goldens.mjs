import { execSync } from 'node:child_process';
// Runs the OLD engine and panel code from web/index.html in Node, on the pinned data in tests/fixtures,
// and writes tests/fixtures/golden.json.gz. The new TypeScript code must reproduce these outputs exactly.
// Run once from app/: node scripts/make-goldens.mjs. web/ was retired at the cutover, so the old page is read from
// git history (commit 940f480, the last one that has it).
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import vm from 'node:vm';
import { toText } from '../tests/text.mjs';
import { serializeEngine } from '../tests/serialize.mjs';

const here = (p) => new URL(p, import.meta.url);
const fx = (n) => JSON.parse(readFileSync(here(`../tests/fixtures/${n}.json`), 'utf8'));
const html = execSync('git show 940f480:web/index.html', { cwd: here('..'), encoding: 'utf8', maxBuffer: 1 << 26 });
const body = html.slice(html.indexOf('const $=id=>'), html.indexOf('/* ---------- boot'));

// --- DOM stubs: enough for the render functions to read the form and write innerHTML
const els = new Map();
const el = (id) => {
  if (!els.has(id)) els.set(id, { id, value: '', checked: false, innerHTML: '', textContent: '', hidden: false, _h: {},
    addEventListener(t, f) { this._h[t] = f; }, setAttribute() {}, removeAttribute() {}, children: [], dataset: {},
    querySelector: () => null, querySelectorAll: () => [], scrollIntoView() {} });
  return els.get(id);
};
const ctx = vm.createContext({ document: { getElementById: el, querySelectorAll: () => [], querySelector: () => null },
  matchMedia: () => ({ matches: false }), console, setTimeout });
vm.runInContext(`{${body}
globalThis.__api={set:(d,r)=>{D=d;R=r},bb,at,inPoly,context,bldZones,zoneLead,assess,visRoute,renderBuyer,renderNeigh,bldHTML,
  triHTML,binfo,dispHTML,mapPanel,streetSearch,setCur:c=>{cur=c},setExample:x=>{example=x},esc,dist}}`, ctx);
const A = ctx.__api;

// --- data as the old boot prepares it
const D = fx('data'), R = fx('rules'), todo = fx('osm_todo'), addr = fx('addresses');
for (const k of ['zoning', 'plan', 'roads', 'streets', 'changes', 'districts', 'soil', 'osm']) for (const f of D[k].features) f._b = A.bb(f.geometry);
for (const f of todo.features) f._b = A.bb(f.geometry);
D.todo = todo; D.addr = addr;
A.set(D, R); A.setExample(false);

// --- strings are stored once in a table; cases point at them by index
const table = [], idx = new Map();
const S = (s) => { if (!idx.has(s)) { idx.set(s, table.length); table.push(s); } return idx.get(s); };

// --- sample points: grid over the study area, kept inside the three districts, plus the example point and zone points
const STUDY = new Set(['San Isidro', 'Jesús María', 'Magdalena del Mar']);
const points = [[-77.05247, -12.0922]];
const [x0, y0, x1, y1] = [-77.075, -12.115, -77.015, -12.075];
for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) {
  const p = [+(x0 + (x1 - x0) * (i + 0.5) / 60).toFixed(6), +(y0 + (y1 - y0) * (j + 0.5) / 60).toFixed(6)];
  const df = A.at(D.districts, p);
  if (df && STUDY.has(df.properties.n)) points.push(p);
}
// plus one point inside every zoning area and every heights-plan area, so small zones are exercised too (spec §Testing):
// the vertex average when it falls inside the shape, otherwise the first inside point of a 7×7 grid over its box
const seen = new Set(points.map((p) => p.join()));
for (const f of [...D.zoning.features, ...D.plan.features]) {
  const g = f.geometry, ring = (g.type === 'Polygon' ? g.coordinates : g.coordinates[0])[0];
  const m = ring.reduce((a, c) => [a[0] + c[0] / ring.length, a[1] + c[1] / ring.length], [0, 0]);
  const tries = [m];
  const [bx0, by0, bx1, by1] = A.bb(g);
  for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) tries.push([bx0 + (bx1 - bx0) * i / 8, by0 + (by1 - by0) * j / 8]);
  const hit = tries.find((q) => A.inPoly(q, g));
  if (!hit) continue;
  const p = [+hit[0].toFixed(6), +hit[1].toFixed(6)];
  if (!seen.has(p.join())) { seen.add(p.join()); points.push(p); }
}
const INPUTS = [{}, { lot: 150 }, { lot: 300 }, { lot: 500 }, { lot: 800 }, { lot: 1200 }, { lot: 500, park: true }, { lot: 300, vis: true }, { lot: 300, w: 25 }];
const ANNOUNCED = [null, 5, 10, 20];
const full = (i) => ({ lot: i.lot ?? null, park: !!i.park, w: i.w ?? null, res: true, vis: !!i.vis });

function setForm(inp, F) {
  el('fl').value = F == null ? '' : String(F); el('lot').value = inp.lot == null ? '' : String(inp.lot);
  el('w').value = inp.w == null ? '' : String(inp.w); el('park').checked = !!inp.park; el('vis').checked = !!inp.vis;
}

const cases = [], perPoint = [];
const t0 = Date.now();
points.forEach((p, pi) => {
  const cur = A.context(p); cur.via = 'tap'; cur.zones = A.bldZones(cur); A.setCur(cur);
  A.renderNeigh();
  perPoint.push({ p, neigh: S(toText(el('neigh').innerHTML)), bld: S(toText(A.bldHTML(cur))) });
  const combos = pi % 10 === 0 ? INPUTS.flatMap((i) => ANNOUNCED.map((F) => [i, F])) : [[{}, null], [{ lot: 300 }, 10]];
  for (const [i, F] of combos) {
    const inp = full(i);
    setForm(inp, F); A.renderBuyer();
    const lead = A.zoneLead(cur, inp), a = A.assess(lead.c, inp, F);
    const eng = serializeEngine(cur, cur.zones, lead, a, A.visRoute(lead.c, inp));
    cases.push({ pi, inp, F, engine: S(JSON.stringify(eng)), buyer: S(toText(el('buyer').innerHTML)) });
  }
});

// --- Límites and Colaborar panels
const tri = D.tripoints.map((t) => S(toText(A.triHTML(t))));
const binfo = D.boundary.features.slice(0, 50).map((f) => { A.binfo(f.properties); return S(toText(el('binfo').innerHTML)); });
const disp = S(toText(A.dispHTML()));
A.mapPanel();
const mapear = S(toText(['mp-pc', 'mp-prog', 'mp-date', 'mp-st', 'mp-nw'].map((k) => el(k).innerHTML || el(k).textContent).join(' ')));
// boot-time lists and KPIs, copied verbatim from the old boot block (web/index.html, after data load)
const P = D.boundary.features, pc = (n) => Math.round(100 * n / P.length) + '%';
const kpis = [pc(P.filter((f) => f.properties.zone_differs).length), pc(P.filter((f) => f.properties.rulebook_differs).length),
  pc(P.filter((f) => f.properties.t_a != null && f.properties.t_b != null && Math.abs(f.properties.t_a - f.properties.t_b) >= 2).length)];
const esc = A.esc;
const cf = D.conflicts.filter((s) => s.gap2 > 0).sort((a, b) => b.gap2 * b.km - a.gap2 * a.km);
const conf = S(toText(cf.map((s, i) => `<li class="b"><button data-i="${i}"><span class="n">${esc(s.street)}</span><span class="pc">${esc(s.gap2)}%</span><span class="s">${esc(s.pair)} · ${esc(s.km)} km · ${esc(s.heights)}</span></button></li>`).join('')));
const triList = html.slice(html.indexOf("$('tri').innerHTML="), html.indexOf("$('tri').addEventListener"));
const TR = D.tripoints.map((t, i) => ({ t, i })).sort((a, b) => (b.t.study - a.t.study) || ((b.t.maxgap || 0) - (a.t.maxgap || 0)) || (b.t.coded - a.t.coded));
const triListHTML = vm.runInNewContext(triList.replace("$('tri').innerHTML=", '').replace(/;\s*$/, ''), { TR, esc });
const tris = S(toText(triListHTML));

// --- street search suggestions
A.streetSearch();
const QUERIES = ['salaverry', 'av salaverry 2431', '28 de julio', 'pezet', 'jr. huiracocha', 'zzz', 'gral garzon', 'javier prado'];
const search = QUERIES.map((q) => {
  el('q').value = q; el('q')._h.input();
  // the old page hides the list without clearing it when nothing matches: only a visible list counts
  const items = el('sugg').hidden ? [] : [...el('sugg').innerHTML.matchAll(/<li[^>]*>(.*?)<\/li>/g)].map((m) => toText(m[1]));
  return { q, items, msg: el('qmsg').textContent };
});

const out = { table, points: perPoint, cases, tri, binfo, disp, mapear, kpis, conf, tris, search };
writeFileSync(here('../tests/fixtures/golden.json.gz'), gzipSync(JSON.stringify(out)));
const flags = new Set(cases.map((c) => JSON.parse(table[c.engine]).o.flag));
const rbs = new Set(cases.map((c) => JSON.parse(table[c.engine]).ctx.rb));
const multi = perPoint.filter((x, i) => JSON.parse(table[cases.find((c) => c.pi === i).engine]).zones).length;
console.log({ points: points.length, cases: cases.length, strings: table.length, flags: [...flags], rulebooks: [...rbs], twoZoneBuildings: multi,
  search: search.map((s) => `${s.q}: ${s.items.length}`), seconds: (Date.now() - t0) / 1000 });
