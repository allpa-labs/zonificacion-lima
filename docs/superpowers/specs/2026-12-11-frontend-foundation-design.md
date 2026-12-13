# Front-end foundation: React + TypeScript + Vite

Date: 2026-12-11 · Status: built and merged in #1 (2026-12-11). Kept as history.

> **Since then:** `web/` is retired and `pages.yml` now builds and publishes `app/dist`. The 3D and analysis design (branch `3d-and-analysis`, `docs/superpowers/specs/2026-12-13-3d-and-analysis-design.md`) draws the 3D buildings and analysis layers with MapLibre alone, so deck.gl was not added. It remains an option for later layers.

## Why

The site is one 880-line `web/index.html` (≈80 KB of compressed inline JS, no build, no tests). It works, but it is hard to change safely, and the next two projects need room it does not have:

1. **Front-end foundation** (this doc): React, TypeScript, Vite; the map as a stack of toggleable layers; a slimmer panel.
2. **3D buildings and organized data**: buildings and zoning envelopes in 3D (deck.gl), typed and split data.
3. **Analysis POC**: daylight, crowding and simulated traffic, each a map layer comparing *now* against *built to the legal maximum*.

The audience is residents ("what could get built behind me, and what would it do to my light and my street?") and anyone reading the city analytically. Analyses must read visually, as layers, with text as support, not as panel prose.

## Goals

- Same product, same numbers: every floor count, verdict, route and impact figure the current site shows is reproduced exactly.
- A code structure where a new map layer or a new analysis is a self-contained module that plugs into a registry, not edits across one big file.
- The rules engine (the core of the product) is pure TypeScript, typed, and covered by tests, including a parity test against the current engine.
- Still static, free, and deployed on GitHub Pages; still open source.

## Non-goals (this project)

- Visual redesign. The look, colours, copy (Spanish) and layout stay as they are; the owner is still learning the product.
- 3D buildings, deck.gl, analysis layers, Overture data, PMTiles. Project 1 only leaves a place for them.
- Changing the Python pipeline beyond its output paths.
- i18n framework, accounts, backend, analytics.

## Anti-goals

- Any changed floor number, verdict or rule citation versus today's site.
- Adding a server, a paid service, an API key or a proprietary library.
- A big-bang rewrite that cannot be checked against the old site piece by piece.
- Wrapping MapLibre in a React map library that hides its API (deck.gl later needs direct access).

## Constraints

- Hosting: GitHub Pages via `.github/workflows/` (currently uploads `web/` as-is).
- Data comes from Python scripts that write `web/data.json`, `web/rules.json`, `web/addresses.json`, `web/osm_todo.json`.
- Shareable URLs must keep working: `#comprar|#vecinos|#bordes|#mapear` and `?p=lon,lat&f=&lot=&w=&vis=1&park=1`.
- Mobile: the bottom "sheet" summary and phone layout behave as today.
- Licences: MapLibre (BSD), React (MIT), Vite (MIT), Zustand (MIT), Vitest (MIT). No new data sources.
- Toolchain available locally: Node 25, npm 11.

## Approaches considered

- **A. MapLibre + deck.gl, React/TS/Vite, static (chosen).** Keeps MapLibre for the 2D zoning map; deck.gl joins in project 2 for 3D and analysis visuals; heavy analysis precomputed by Python or run in web workers. Stays free and static. Trade-off: deck.gl shadows are experimental, so sun-hour numbers will be our own computation.
- **B. CesiumJS.** Best built-in 3D and shadows, but heavy, weak for flat zoning maps, and replaces MapLibre entirely.
- **C. MapLibre only.** Simplest; cannot cast shadows, so it rules out the daylight analysis.
- Mapbox GL JS was considered and rejected: proprietary, needs a token, paid above a free tier. MapLibre shares its API, so the door stays open.

## Design

### Layout of the repo

```
app/                      the new front end (Vite project)
  index.html
  public/                 copied as-is to the site root
    data/                 data.json, rules.json, addresses.json, osm_todo.json (written by Python)
    fonts/                glyphs (moved from web/fonts)
  src/
    main.tsx, App.tsx
    domain/               pure TS, no DOM, no MapLibre — unit-tested
      types.ts            shapes of data.json and rules.json
      geometry.ts         bbox, point-in-polygon, distances, nearest, adjacent
      spatial.ts          the indexed dataset (features + bboxes), lookups `at`, `nearest`, `osmNear`
      engine/             context, evaluateBase, evaluate, bonuses, visRoute, lotFor, assess, routes, verdict
      impact.ts           apartments / residents / cars / water
      search.ts           street + address parsing and matching
    data/load.ts          fetch with progress, build the indexed dataset
    state/store.ts        Zustand store: view, selected point, inputs, active layers, mode
    map/
      MapView.tsx         creates the MapLibre map once, exposes it via context
      layers/             one module per layer: zoning, heights, plan, osm, todo, new-buildings,
                          streets, changes, districts, boundary, tripoints, dispute
      registry.ts         list of layer modules; LayerControl and Legend are built from it
      LayerControl.tsx, Legend.tsx
    features/             one folder per tab, React components for panel text
      comprar/ vecinos/ bordes/ mapear/
    ui/                   Card, Ladder, Sheet, Tabs, shared bits
    styles/               the existing CSS, moved as-is (global), split later
  tests/                  Vitest: engine unit tests + parity fixtures
web/                      old site, kept until parity is signed off, then removed
```

### Layer module contract

Each map layer is one module that owns its sources, styling, legend entry and click behaviour:

```ts
interface MapLayerModule {
  id: string;                     // 'heights'
  label: string;                  // 'Altura permitida'
  group: 'base' | 'context' | 'analysis';
  views: View[] | 'all';          // tabs where it is offered
  defaultOn: boolean | ((view: View) => boolean);
  add(map: maplibregl.Map, data: Dataset): void;
  setVisible(map: maplibregl.Map, on: boolean): void;
  legend?: () => ReactNode;
  onClick?: (feature, ctx) => void;
}
```

Project 2 adds a second kind, `DeckLayerModule`, returning deck.gl layers for a single `MapboxOverlay` (interleaved with MapLibre). The registry and LayerControl treat both kinds the same, so analysis layers drop in without touching existing ones. Today's "Zonas / Altura permitida" toggle becomes the first use of LayerControl (same two buttons, same look).

### State and data flow

- `data/load.ts` fetches `data.json` and `rules.json` with the current progress text, adds bboxes once, and returns a typed `Dataset`. `addresses.json` and `osm_todo.json` load afterwards, as today.
- A Zustand store holds view (from the hash), selected point, form inputs, active layers, and `example` flag. The map writes to it on click/geolocate; panels read from it.
- Panels call pure `domain/` functions (`assess`, `impact`, …) with `(dataset, rules, context, inputs)` — no globals.
- URL: hash ↔ view, query ↔ point and inputs, both kept in sync by one small module.

### Parity safety net

- `tests/parity/`: a Node script extracts the old engine block from `web/index.html` (the code between `/* ---------- geometry` and `function ladderHTML`), runs it with the real `data.json` / `rules.json` on a fixed set of ≈2,000 sample points (grid over the three districts plus every zone centroid) × a set of inputs (no lot, 150/300/500/800/1200 m², park on/off, VIS on/off, announced floors 5/10/20), and writes golden JSON. Vitest runs the new TS engine on the same cases and must match exactly (`lo, hi, max, pmax, flag, steps, colin, colinx, routes, verdict`).
- Panel parity is checked by eye per tab against the old site on the same `?p=` links, in desktop and mobile widths.

Decisions after the builder check (builder's calls, open to the owner):

- **Parity covers the full panel path**, not just `assess`: `context → bldZones → zoneLead → assess(c, inp, F)`, plus `impact` and `visRoute`. The extraction takes the old script from `/* ---------- geometry` through the HTML helpers it needs (`bldAt`, `bldZones`, `zoneLead`), with `osm_todo.json` loaded (the state a person sees once the page finishes loading). HTML-only helpers are stubbed.
- **Goldens are frozen**: `tests/fixtures/` holds a pinned copy of `data.json`, `rules.json`, `osm_todo.json` and the generated golden JSON. The parity test runs against the pinned copy, so a data refresh never breaks CI. It stays after `web/` is removed, as a regression test; regenerating goldens after an intentional rule change is a deliberate, reviewed step.
- **Cutover order**: the live site keeps deploying `web/` until every tab is ported and signed off. During the transition `app/public/data/` is a gitignored copy synced from `web/` by an npm script. At cutover, in one commit: data files `git mv` to `app/public/data/`, Python output paths change, the workflow switches to `app/dist`, `web/` is deleted.
- **Panel sign-off**: Claude compares old and new side by side in the browser on a fixed list of `?p=` links (one per rulebook, the two-zone building case, the example point) at desktop and phone widths, and records it in the PR. The owner signs off in the PR review.
- **MapLibre stays pinned at 4.7.1** (what unpkg serves today). Upgrading to 5.x is a separate, later change, decided with deck.gl's version in project 2.

### Deploy

The Pages workflow gains `actions/setup-node`, `npm ci`, `npm test`, `npm run build` in `app/`, and uploads `app/dist`. Vite `base: './'` so it works under the repo sub-path.

### Python pipeline

Output paths change from `web/…` to `app/public/data/…` in `build_app_data.py`, `build_addresses.py`, `mapping_tasks.py` (and the legacy `build_map_data.py`). Existing generated files are moved with `git mv`. README and DATA.md updated.

## Left to the builder

- Exact component split inside each `features/` tab, and whether HTML-string helpers become JSX one-to-one (preferred) or in stages.
- Whether CSS stays one global file in this project (preferred: yes, moved as-is) or moves to CSS modules.
- Order of porting the tabs, as long as each is verified before the next.
- Sample-point selection details for parity fixtures, as long as every rulebook (ATN2, SI, MAG3) and every residential/commercial zone code is covered.
