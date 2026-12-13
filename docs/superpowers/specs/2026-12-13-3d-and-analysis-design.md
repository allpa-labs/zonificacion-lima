# 3D buildings and analysis layers: design

Status: the owner chose the ghost option and the typical-lot height on 2026-12-12 and asked for phases 2 and 3
to be built end to end on `3d-and-analysis`. The phase 3 details below are calls made in the thread and
announced to the owner. Earlier decisions are in `2026-12-12-3d-and-analysis-notes.md`.

## Why
A resident should be able to see what could go up around them and what it would do to their daylight, how
crowded the area would get, and the traffic. The same layers serve anyone reading the city analytically. Each
analysis is a **visual map layer** with short supporting text on the map, not text in the left panel.

## Goals, non-goals and anti-goals
- Goals: typed building data with heights and their source. A 3D view. A zoning "ghost". Daylight, crowding
  and traffic layers, each comparing **today** with **what zoning allows**.
- Non-goals: lot-by-lot accuracy (there are no parcels), traffic calibrated to counts, paid data, a server.
- Anti-goals: presenting estimates as facts. Every estimated value is drawn pale or labelled "estimado" or
  "simulado", and the assumptions are written next to the layer.

## Approaches considered for "what zoning allows"
- (a) **Ghost on each existing building outline. Chosen.** This gives a like-for-like comparison of today and
  full build-out, building by building, which daylight needs.
- (b) One box per block. Coarser, and needs the IMP block layer, which is not in the app.
- (c) Only around the tapped point. Loses the city-wide picture.

Ghost height: floors for a **typical 300 m² lot without bonuses** (`tb`). This is the value the "Altura
permitida" map already paints. A heights-plan strip (`plan.tb`) wins over the zone under it. Zones without
`tb` (parks, facilities, formula zones without a road width) get no ghost. A ghost is drawn only where it is
taller than today.

## Data (phase 2)
- `src/domain/buildings.ts` builds one typed `Building` per OpenStreetMap outline (`osm` plus `osm_todo`):
  footprint, area, floors, height in metres, source (`osm` | `estimado` | `none`), zone code, residential
  yes/no, allowed floors and allowed height. Floors are 3 m (`floor_m` in the rulebooks).
- Heights: OSM `building:levels` first. Otherwise an estimated height from 3D-GloBFP, written by
  `scripts/build_heights.py` to `app/public/data/heights_est.json` (`{osm id: metres}`, area-weighted over the
  overlapping GloBFP footprints). Until that file exists, those buildings are `none`: drawn flat, with no
  residents counted today.
- DATA.md is updated: 3D-GloBFP is now also used for the estimated heights.

## Map (my calls)
- MapLibre's own `fill-extrusion` draws the buildings and the ghosts, and plain fill and line layers draw the
  analyses. deck.gl is not needed for these layers, so it is not added (the decided stack allowed it; it stays
  an option for later layers).
- A second bar on the map: **3D**, **Sol**, **Densidad**, **Tráfico**, and a **Hoy / Con lo permitido**
  switch. Sol adds a date (21 jun, 21 dic) and an hour slider (7:00–17:00). The map legend box carries the
  layer's legend, its assumptions, and the numbers for the tapped point.
- 3D: today's buildings are solid when the height is from OSM and pale when estimated. Ghosts are
  see-through, at allowed height. 3D tilts the map.

## Analyses (phase 3, my calls)
- **Daylight.** The sun position comes from the NOAA formulas. The shadow of each building is the convex hull
  of its footprint and the footprint shifted by h / tan(sun altitude), away from the sun. "Con lo
  permitido" uses max(today, allowed). For the tapped point: hours of direct sun on the chosen day (15-minute
  steps), and the share of the 250 m ring in shadow at the chosen hour, today versus allowed.
- **Crowding.** Residents per building = floors × footprint × 0.8 saleable / 70 m² per flat × 3 people per
  flat (the `impact` constants already in rules.json). Only residential and commercial zones (R*, C*, VT)
  count, and commercial zones (CV, CZ, CM) count half their floor area as housing (`impact.mixed_share`,
  an assumption). Today's total is then scaled to the 2025 census of the three districts (261,323,
  `impact.census`). The same factor applies to the allowed scenario and to traffic. Uncalibrated, the model
  gave about 288k. Summed on a 100 m grid and shown as residents per hectare. The switch shows today,
  allowed, or the increase.
- **Traffic (simulated).** Morning peak car trips = flats × 1 car × 0.4 trips per car in the peak hour (a
  stated assumption, in `rules.json` `traffic`). Each cell's trips start at the nearest street node and follow
  the shortest path over the OSM street network to the nearest avenue that has an IMP width. Flows are summed
  per street segment and coloured by cars per hour. The tapped point shows its nearest street, today versus
  allowed.

## Performance
The model build (about 250 ms), the shadows (about 50 ms for each slider step) and the sun hours at the
tapped point run in a Web Worker (`src/workers/`). Shadow requests are coalesced, so the latest one wins,
and they reach MapLibre as blob URLs so that it parses them off the main thread.

## Left to the builder
Exact colours and breaks, the performance tactics (spatial bins), and how the URL keeps the layer state.
