// Performance check for the built site. Run `npm run build` first, then `npm run perf`.
// It starts `vite preview`, opens both pages in headless Chromium and:
//   - fails on fixed counts that do not depend on how fast the machine is (idle frames, canvas pixels, shadow map
//     size, draw calls, pick answers, JS size)
//   - warns when a timing is more than 30% over baseline.json (median of 3). Headless Chromium draws WebGL on the
//     CPU (SwiftShader), so timings are only comparable on the same kind of machine.
// PERF_PORT changes the port (default 5185). PERF_UPDATE=1 writes the measured timings as the new baseline.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { chromium } from 'playwright';

const here = (p) => new URL(p, import.meta.url), app = here('../../'), dist = here('../../dist/');
const PORT = +(process.env.PERF_PORT || 5185), BASE = `http://localhost:${PORT}/`;
const BUDGET = {
  /** kB gzip of each page's own script; shared chunks are reported, not budgeted */
  js: { 'modelo.html': 210, 'index.html': 260 },
  /** canvas pixels, millions: desktop at the normal tier, phone at the low tier */
  mp: { normal: 3.2, low: 1.2 },
  shadow: { normal: 2048, low: 1024 },
  /** GL draw calls in one frame, shadows included */
  calls: 1000,
};
const SLACK = 1.3;
const hard = [], soft = [], seen = {};
const check = (ok, what, got, limit) => { (ok ? console.log : console.error)(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}${limit === undefined ? '' : ` (limit ${limit})`}`); if (!ok) hard.push(what); };
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const timing = (key, runs) => { const m = +median(runs).toFixed(2); seen[key] = m; const base = baseline[key]; const ok = !base || m <= base * SLACK; console.log(`${ok ? 'ok  ' : 'SLOW'} ${key}: median ${m} of [${runs.map((r) => +r.toFixed(1)).join(', ')}]${base ? ` (baseline ${base}, warn over ${(base * SLACK).toFixed(1)})` : ' (no baseline)'}`); if (!ok) soft.push(key); };
let baseline = {}; try { baseline = JSON.parse(readFileSync(here('./baseline.json'), 'utf8')); } catch {}

/** Counts animation frames and WebGL draw calls on the page. */
const counters = () => {
  window.__raf = 0; const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (f) => raf((t) => { window.__raf++; f(t); });
  window.__gl = 0;
  for (const C of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) for (const m of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const f = C?.prototype[m]; if (f) C.prototype[m] = function (...a) { window.__gl++; return f.apply(this, a); }; }
  window.__lt = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try { localStorage.setItem('alto.guia.2', '1'); } catch {}   // no guide
};
const counts = (page) => page.evaluate(() => [window.__raf, window.__gl]);
/** Wait until no frame has been asked for during a whole second (at most `most` ms). */
async function settle(page, most = 120000) {
  const t0 = Date.now(); let was = await counts(page);
  for (;;) { await page.waitForTimeout(1000); const now = await counts(page); if (now[0] === was[0]) return Date.now() - t0; if (Date.now() - t0 > most) return -1; was = now; }
}
/** Frames and draw calls during two seconds without input. */
async function idle(page) { const a = await counts(page); await page.waitForTimeout(2000); const z = await counts(page); return { raf: z[0] - a[0], gl: z[1] - a[1] }; }
async function open(browser, path, o) {
  const ctx = await browser.newContext(o), page = await ctx.newPage(); await page.addInitScript(counters);
  page.on('pageerror', (e) => check(false, `no page error on ${path}`, e.message));
  return { ctx, page };
}
const ready = (page) => page.waitForFunction(() => window.city && window.city.ready, null, { timeout: 180000, polling: 250 });

// ---------- JS size ----------
function sizes() {
  for (const html of Object.keys(BUDGET.js)) {
    const src = readFileSync(new URL(html, dist), 'utf8'), entry = /<script type="module"[^>]*src="\.?\/?([^"]+)"/.exec(src)[1], shared = [...src.matchAll(/<link rel="modulepreload"[^>]*href="\.?\/?([^"]+)"/g)].map((m) => m[1]);
    const kb = (f) => gzipSync(readFileSync(new URL(f, dist)), { level: 9 }).length / 1024, own = kb(entry), all = own + shared.reduce((a, f) => a + kb(f), 0);
    check(own <= BUDGET.js[html], `${html} script, gzip kB`, `${own.toFixed(1)} (with shared chunks ${all.toFixed(1)})`, BUDGET.js[html]);
  }
}

// ---------- the 3D page ----------
async function model(browser) {
  // a Retina laptop
  const { ctx, page } = await open(browser, 'modelo.html', { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await page.goto(BASE + 'modelo.html?tier=normal'); await ready(page);
  check((await settle(page)) >= 0, 'modelo.html stops drawing after load', 'settled');
  const still = await idle(page); check(still.raf === 0 && still.gl === 0, 'modelo.html idle frames and draws in 2 s', `${still.raf} frames, ${still.gl} draws`, 0);
  const m = await page.evaluate(() => {
    const c = window.city, R = c.renderer, gl = R.getContext(), px = new Uint8Array(4), el = R.domElement;
    // readPixels waits for the drawing to finish; gl.finish does not in Chromium
    const frame = (relight) => { const g0 = window.__gl, t = performance.now(); c.relight = relight; c.dirty = true; c.frame(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return [performance.now() - t, window.__gl - g0]; };
    frame(false); const plain = [0, 1, 2].map(() => frame(false)), lit = [0, 1, 2].map(() => frame(true));
    // pick: the quick way against walking every building, on a grid of screen points, today and fully grown
    const pts = []; for (let i = 0; i < 24; i++) for (let j = 0; j < 16; j++) pts.push([0.02 + i * 0.04, 0.03 + j * 0.06]);
    const id = (q) => q && [q.x, q.y, q.building && c.near().indexOf(q.building)].join();
    let mismatches = 0;
    for (const g of [true, false]) { c.setTime(g, true); c.frame(true); pts.forEach((p) => { if (id(c.pick(...p, true)) !== id(c.pick(...p))) mismatches++; }); }
    const pick = [0, 1, 2].map(() => { const t = performance.now(); for (const p of pts) c.pick(...p); return (performance.now() - t) / pts.length; });
    return { w: el.width, h: el.height, shadow: c.shadowRT.width, quality: c.quality, plain: plain.map((f) => f[0]), lit: lit.map((f) => f[0]), calls: Math.max(...lit.map((f) => f[1]), ...plain.map((f) => f[1])), mismatches, n: pts.length * 2, pick };
  });
  check((m.w * m.h) / 1e6 <= BUDGET.mp.normal, 'modelo.html canvas at 1440x900 @2x, MP', `${((m.w * m.h) / 1e6).toFixed(2)} (${m.w}x${m.h})`, BUDGET.mp.normal);
  check(m.shadow <= BUDGET.shadow.normal, 'modelo.html shadow map, px', m.shadow, BUDGET.shadow.normal);
  check(m.calls <= BUDGET.calls, 'modelo.html draw calls per frame', m.calls, BUDGET.calls);
  check(m.mismatches === 0, `modelo.html pick answers different from the slow walk, of ${m.n}`, m.mismatches, 0);
  timing('frame1440x900@2xMs', m.plain); timing('frameWithShadowsMs', m.lit); timing('pickMs', m.pick);
  await ctx.close();

  // every way of changing the picture ends with the right picture, then the loop stops
  {
    const { ctx, page } = await open(browser, 'modelo.html', { viewport: { width: 800, height: 500 } });
    await page.goto(BASE + 'modelo.html?tier=normal'); await ready(page); await settle(page);
    await page.evaluate(() => { const c = window.city, R = c.renderer, o = R.render.bind(R); R.render = (s, cam) => { o(s, cam); if (s === c.scene && cam === c.camera && !s.overrideMaterial) window.__drawn = { m: cam.matrixWorld.elements.map((v) => v.toFixed(2)).join(), g: c.grown, w: R.domElement.width }; }; });
    const shown = () => page.evaluate(() => { const c = window.city, d = window.__drawn; c.camera.updateMatrixWorld(); return !!d && d.m === c.camera.matrixWorld.elements.map((v) => v.toFixed(2)).join() && d.g === c.grown && d.w === c.renderer.domElement.width; });
    const step = async (what, act) => { await act(); const t = await settle(page); const s = await idle(page); check(t >= 0 && s.raf === 0 && s.gl === 0 && (await shown()), `after ${what}: last frame up to date, then 2 s idle`, `${s.raf} frames, ${s.gl} draws`); };
    await step('growing to the zoning height', () => page.evaluate(() => window.city.setTime(true)));
    await step('a drag', async () => { await page.mouse.move(400, 250); await page.mouse.down(); await page.mouse.move(404, 251, { steps: 2 }); await page.mouse.up(); });
    await step('a resize', () => page.setViewportSize({ width: 700, height: 460 }));
    await step('moving to new tiles', async () => { await page.evaluate(() => { const c = window.city, t = c.controls.target; c.goTo(t.x + 900, t.y + 400); }); await ready(page); });
    check(await page.evaluate(() => window.city.renderer.domElement.width === 700 * Math.min(devicePixelRatio, 1.5)), 'canvas follows the resize', 'ok');
    await ctx.close();
  }

  // a phone: low tier
  {
    const { ctx, page } = await open(browser, 'modelo.html', { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
    await page.goto(BASE + 'modelo.html'); await ready(page);
    const q = await page.evaluate(() => { const c = window.city, el = c.renderer.domElement; return { tier: c.quality.tier, w: el.width, h: el.height, shadow: c.shadowRT.width }; });
    check(q.tier === 'low', 'a phone gets the low tier', q.tier);
    check((q.w * q.h) / 1e6 <= BUDGET.mp.low, 'modelo.html canvas on a phone, MP', `${((q.w * q.h) / 1e6).toFixed(2)} (${q.w}x${q.h})`, BUDGET.mp.low);
    check(q.shadow <= BUDGET.shadow.low, 'modelo.html shadow map on a phone, px', q.shadow, BUDGET.shadow.low);
    await ctx.close();
  }
}

// ---------- the main map ----------
async function map(browser) {
  const { ctx, page } = await open(browser, 'index.html', { viewport: { width: 1440, height: 900 } });
  const todo = page.waitForResponse(/osm_todo\.json/, { timeout: 30000 }).then(() => true, () => false);
  await page.goto(BASE + 'index.html'); await page.waitForLoadState('networkidle');
  check(await todo, 'index.html loads osm_todo.json once idle', 'loaded');
  await page.waitForTimeout(3000);
  const s = await idle(page); check(s.raf === 0 && s.gl === 0, 'index.html idle frames and draws in 2 s', `${s.raf} frames, ${s.gl} draws`, 0);
  await ctx.close();
}

// ---------- loading on a phone, 4x slower CPU ----------
async function load(browser) {
  for (const path of ['index.html', 'modelo.html']) {
    const sum = [], most = [];
    for (let i = 0; i < 3; i++) {
      const { ctx, page } = await open(browser, path, { viewport: { width: 412, height: 860 }, deviceScaleFactor: 2.6, isMobile: true, hasTouch: true });
      const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await page.goto(BASE + path); if (path === 'modelo.html') await ready(page); else await page.waitForLoadState('networkidle');
      await page.waitForTimeout(4000);
      const lt = await page.evaluate(() => window.__lt); sum.push(lt.reduce((a, b) => a + b, 0)); most.push(Math.max(0, ...lt));
      await ctx.close();
    }
    timing(`${path} long tasks at 4x CPU, total ms`, sum); timing(`${path} longest task at 4x CPU, ms`, most);
  }
}

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: app, stdio: 'ignore', detached: true });
let browser;
try {
  for (let i = 0; ; i++) { try { if ((await fetch(BASE + 'modelo.html')).ok) break; } catch {} if (i > 60) throw new Error('vite preview did not start'); await new Promise((r) => setTimeout(r, 500)); }
  browser = await chromium.launch();
  sizes(); await model(browser); await map(browser); await load(browser);
} catch (e) { check(false, 'the check ran to the end', e.stack ?? e); }
finally { await browser?.close(); try { process.kill(-server.pid); } catch {} }

if (process.env.PERF_UPDATE) { writeFileSync(here('./baseline.json'), JSON.stringify(seen, null, 2) + '\n'); console.log('baseline.json updated'); }
if (soft.length) console.log(`::warning::slower than baseline (+${Math.round((SLACK - 1) * 100)}%): ${soft.join('; ')}`);
if (hard.length) { console.error(`\n${hard.length} check(s) failed: ${hard.join('; ')}`); process.exit(1); }
console.log('\nall hard checks passed');
