# Exploration: densification pressure on avenues (2026-12-11)

Question: can we tell someone renting or buying near an avenue that it may get much more congested, as
happened on Av. Salaverry and Av. San Felipe, and show the pressure new buildings put on roads, water and soil?

Status: first pass, not in the app. Code: `scripts/sim_pressure.py`. Output: `data/sim/corredores.csv`,
`data/sim/parametros.json`. Data-source research with source tags: `notes/sim_data_sources.md`.

## Method

1. **Allowed floor area.** For every zoning polygon where housing is allowed (RDB, RDM, RDA, RDMA, CZ, CV, CM, VT):
   land x 70% (30% open space) x allowed floors at a 300 m² lot (`tbase`).
2. **Built floor area.** OSM footprints x floors. Floors come from OSM where tagged (12% of footprint area),
   else 3D-GloBFP 2020 height / 3 m (87%), else 2 floors.
3. **Headroom.** Allowed minus built, never below zero. Flats = headroom x 80% saleable / 70 m².
4. **Avenue.** Each polygon loads the nearest avenue of the MML road system within 400 m.
5. **Rush-hour car trips per new flat.** A band from 0.18 (derived from JICA 2012: 204 cars per 1,000
   households, 2.7 trips per person per day in the centre, 15.2% by car, 15.2% of trips at 7–8 am) to 0.38
   (ITE land use 221, mid-rise flats, AM peak).
6. **Capacity.** Lanes (MML cross-sections, both directions) x 1,900 x green-time share (0.45 arterials,
   0.40 collectors; FHWA HPMS defaults): about 855 and 760 cars per lane per hour.
7. **Two scenarios.**
   - **Frente:** only lots facing the avenue (within 60 m) rebuild. This is where zoning gives the extra height,
     and where the Salaverry and San Felipe towers went up.
   - **Todo:** the whole 400 m catchment rebuilds. This is an upper bound, not a forecast.

## What it shows

| Avenue | Built on facing lots (floor area / land) | Sentinel-2 flags 2022→26 | Extra flats, Frente | Added rush-hour load, Frente | Added load, Todo |
|---|---|---|---|---|---|
| Salaverry | 1.5 | 9 (most of any avenue) | 6,000 | 32–67% of capacity | 148–313% |
| San Felipe | 1.8 | 3 | 1,300 | 7–16% | 42–89% |
| Arnaldo Márquez | 1.0 | 0 | 9,700 | 115–243% | 168–356% |
| Javier Prado (expressway section) | 1.2 | 3 | 14,000 | 42–89% | 121–256% |
| Brasil | 1.3 | 3 | 7,800 | 21–43% | 46–98% |

- **Two different stories.**
  - San Felipe is already among the most built-up frontages: its towers are there and little headroom is left.
  - Salaverry is both already densifying (most new-building flags) and still has a lot of room.
  - A buyer needs both signals: "this avenue already densified" and "this avenue can still take a lot more".
- **Arnaldo Márquez (Jesús María) stands out as possibly next.**
  - Two lanes, zoning that allows much more on its frontage, and it already tops the volunteer list of large
    buildings without a floor count.
  - This is a model result, not an observation: check on the ground before saying it publicly.
- **Absolute numbers are not credible yet.**
  - Built floor area is undercounted: the 2020 satellite heights miss towers, and OSM has floors for only 8% of buildings.
  - So headroom is overstated: the "Todo" scenario implies 4x today's floor area.
  - Use rankings and bands, never a single number, and never "will be congested".

## Legal context worth telling users

Ord. 2087-MML required an Estudio de Impacto Vial for multifamily buildings over 10 floors. Indecopi declared
that requirement an illegal bureaucratic barrier: Res. 0530-2025/CEB, confirmed by Res. 0252-2026/SEL of 5 June 2026
(per the research report; verify the published text before citing). So individual towers may no longer study
their traffic impact, and nobody adds up the cumulative impact. That is the gap this layer would fill.

## Main gaps (see `notes/sim_data_sources.md`)

- **No open traffic counts** on these avenues. Without a baseline we can say "adds X cars per hour, about Y% of
  what its lanes carry", not "will be congested". Next step: a transparency request (Ley 27806) to MML and ATU
  for counts and any EIVs filed for buildings on Salaverry, San Felipe, Brasil and Márquez.
- **Travel behaviour is from 2012** (JICA). ATU's 2023 survey has no published results.
- **No open SEDAPAL capacity data.** For water we can show added demand, but not whether the network can supply it.
- **No open GTFS for Lima buses.**
- **Population:** INEI block counts have no open geometry. Meta HRSL or WorldPop (CC BY) scaled to INEI
  district totals is the open option.
- **To check:** the app's water figure (155 L per person per day, RNE IS.010 as amended in 2025). The research
  agent recalled that IS.010 sets multifamily allowances per flat by number of bedrooms. Re-read the amended text.

## Product idea (for discussion)

A "Presión en tu avenida" card in Comprar and Vecinos, for the nearest avenue:
- **Ya se densificó:** how built up its frontage already is, relative to the other avenues, and new buildings seen since 2022.
- **Puede crecer:** extra flats its frontage allows, as a range.
- **En hora punta:** added cars per hour as a range and as a share of what its lanes carry, compared with the other avenues.
- **Agua:** added daily demand, with the note that SEDAPAL does not publish network capacity.
- **Suelo:** reuse the existing CISMID card.
- **Qué puedes hacer:** ask the municipality for the EIV or traffic counts (template), and attend the public hearing if there is one.

Wording rule: always "podría" and a range, the source of every figure, and "no es una predicción".

Better numbers before release:
1. Replace GloBFP with Mapillary-assisted floor counts on the frontages (98% of priority buildings have a photo).
2. Calibrate a realistic 10-year pace from the observed 2022→2026 change flags.
3. Get baseline counts through the transparency request.
