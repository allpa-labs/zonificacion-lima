# 3D buildings and analysis — design notes (in progress)

Status: brainstorming, not an approved design. Next step: finish the open questions below, write the full
design doc next to this file, run the builder check, get the owner's approval, then write the plan.

## What the owner wants
- **Phase 2: 3D buildings and organized, typed data**, so analysis layers can plug in.
- **Phase 3: analysis proof of concept.** Daylight, crowding and traffic, each a **visual map layer** with
  short supporting text. Not text in the left panel.
- **Who it's for:** residents ("in 10 years, could a big building go up behind me? What happens to my
  daylight, my traffic? Is it even allowed?") and anyone looking at the city analytically.
- **Limits:**
  - Open source and free data only, nothing paid until further notice.
  - Traffic is simulated or generated only; there is no historical "before".
- **Order:** phase 2 first, because daylight needs the 3D buildings. Both phases are built on branch
  `3d-and-analysis`.
- **Stack (decided earlier):** MapLibre plus deck.gl on top of the React/TS/Vite app in `app/` (merged in
  allpa-labs/zonificacion-lima#1). Still a static site.

## Decided
- **Building heights:**
  - Use the real OpenStreetMap height where there is one: 1,076 buildings with floors in
    `app/public/data/data.json` `osm`.
  - Elsewhere, draw a pale height labelled "estimado". That covers the 7,347 buildings without floors in
    `osm_todo.json`.
  - Start with **3D-GloBFP** (CC BY 4.0, 2020; `scripts/fetch_heights.py` already downloads it). This
    changes the rule in DATA.md that it is used "only for prioritizing mapping". Update DATA.md accordingly.
  - Its known weakness: it underestimates tall buildings (see `notes/data_check.md`).
  - Add **Google Open Buildings 2.5D Temporal** later. It covers Peru with yearly heights 2016–2023, under
    CC BY 4.0 or ODbL, but is only on Earth Engine, so the owner needs a free account. Then compare both
    against the OSM heights and use the better one as the default.
- **Overture was checked (release 2026-11-18.0, bbox −77.075,−12.115 → −77.015,−12.075):**
  - 42,511 buildings, of which 1,131 have a height or floor count, all from OpenStreetMap.
  - Its Google and Microsoft footprints have no heights.
  - So Overture is useful for footprints at most, not heights.

## Open
1. **How to draw "what zoning allows".** There are no lots/parcels, only zoning areas. Options proposed:
   - (a) a see-through "ghost" at the zoning maximum on each existing building outline. This is the
     recommended one: it supports a today-versus-built-out comparison for daylight.
   - (b) one box per city block (manzana, IMP).
   - (c) only around the tapped point (≈250 m).

   **Decided 2026-12-12:** option (a), at the typical-lot height (300 m², no bonus). See
   `2026-12-13-3d-and-analysis-design.md`, which supersedes these notes.
2. Phase 3 specifics:
   - the sun dates and hours for daylight;
   - the crowding measure (people per block today versus at full build-out);
   - the traffic simulation method (trips generated from allowed density) and what to show.
