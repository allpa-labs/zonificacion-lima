# Data check: Magdalena del Mar, Jesús María, San Isidro

Run on 2026-12-07. Scripts are in `scripts/`; downloaded data is in `data/`.

## Verdict

The prototype is feasible on real data. Zoning polygons come from the IMP's public ArcGIS service, so nothing needs tracing from PDFs. The gap is **building parameters (height, minimum lot)**:
- Jesús María and Magdalena: extractable now from Ord. 1015-MML.
- San Isidro: needs digitizing (scanned ordinance plus a heights plan).

## Sources tested

| Source | Status | Notes |
|---|---|---|
| **IMP zoning layer** `Zonficacion_Urbana_Vigente_LM_Vista_Pública` (services5.arcgis.com/bHvzrGGxW8wP6Utm) | ✅ Public, queryable, GeoJSON export | 131,386 polygons citywide, last edited 23 Nov 2026. Fields: zone code, class, ordinance, date. **No license declared.** Max 2,000 records per request, so the downloader pages through. |
| Same layer, fields | ⚠️ Incomplete | `nombdist` (district) empty for ~47k polygons, so filter spatially. `ordenanza` filled for only 34 of 2,035 polygons in the 3 districts (recent specific changes only). `ultima_actualizacion` empty. |
| IMP district boundaries `Distrito_IMP` | ✅ | 42 districts (Lima province only, no Callao). |
| IMP road system `SISTEMA_VIAL_METROPOLITANO` / `SECCIONES_VIALES` | ✅, dated 2020 / 2023 | `SECC_TOTAL` gives the road section width on metropolitan roads only. This feeds the 1.5(a+r) height formula. |
| IMP zoning changes `Limite_Ordenanzas_Cambio_Zonificacion` | ✅ | 13 in the area (2024–25), each with a link to the ordinance on Google Drive. Basis for a change tracker. |
| IMP specific changes `D_1501_Cambio_especifico_zonificacion` | ✅, dated 2024 | 77 in the area (40 in Jesús María). From and to zones are recorded. At least one date is clearly wrong (2028). |
| IMP blocks `Manzanas_LM` | ✅, dated 2023 | 116k blocks citywide. **No lot (parcel) layer for these districts.** |
| IMP seismic microzoning (CISMID) | ✅ | Text fields have broken accents (encoding errors). |
| IMP "Alturas Máximas de Edificación" | ⚠️ Not zoning | Looks like airport obstacle-limitation surfaces on a 100 m grid. Useful as an aviation cap, not as zoning height. Meaning not confirmed. |
| IMP "Altura de Edificaciones" | ❌ | 0 features in this area. |
| District zoning plan PDFs (IMP page, hosted on Google Drive) | ✅ | Vector AutoCAD drawings with no coordinates. Dates: Magdalena Jun 2026, Jesús María and San Isidro May 2025. Not needed now that the service exists. |
| **Ord. 1015-MML** (ATN II parameters: Jesús María, Magdalena, and neighbours Lince, Pueblo Libre, Breña, San Miguel, Surquillo, La Victoria) | ✅ Text PDF | Tables 04 and 05 give lot, frontage, floors, open area and parking by zone. |
| Ord. 1076-MML (also listed for ATN II) | ❌ 404 on the IMP site | May modify Table 04. Get it from El Peruano. |
| **Ord. 950-MML** (San Isidro plan and parameters) | ⚠️ Scanned image, no text | Needs OCR or manual transcription. |
| San Isidro heights plan (Feb 2024, IMP) | ⚠️ Vector PDF, heights not readable as text | Needs georeferencing and digitizing. |
| Ord. 1328-MML (San Isidro uses, 2009) | ✅ Text | Has street-specific rules, e.g. the San Isidro side of Av. Salaverry between Sánchez Carrión and Canevaro (RDA, compatible with offices). |
| OpenStreetMap streets | ✅ via a mirror (maps.mail.ru) | overpass-api.de reset the connection. |
| COFOPRI parcel service | ❌ | DNS does not resolve (their side). |

## Boundary finding

Method: a point every 25 m along each district boundary that touches the 3 districts (29.6 km in total), comparing the nearest zone on each side (within 70 m).

- **48%** of points have a different zone code on each side.
- **77%** fall under a different parameter rulebook on each side, even where the code matches. San Isidro (ATN III, Ord. 950) borders ATN II districts (Ord. 1015/1076), and Miraflores and San Borja are ATN III but under different ordinances (920, 1063).
- Top conflicts between buildable zones (residential or commercial on both sides):
  - Av. Guardia Civil, San Isidro / San Borja: RDM vs CZ.
  - Av. José Gálvez Barrenechea, San Isidro / San Borja: RDM vs RDA.
  - Av. Brasil, Jesús María / Pueblo Libre: CZ vs RDA.
  - Jr. Ramírez del Villar, San Isidro / Surquillo: RDB vs RDM.
  - Av. Sánchez Carrión, Magdalena / Jesús María: CZ vs RDA.
  - Av. Salaverry, Jesús María / San Isidro: CZ vs RDA.
- A same code is not the same rule. RDB in ATN II (Ord. 1015) allows 3 floors for a single-family home and 4 (5 on parks or avenues wider than 20 m) for multifamily on 200 m². RDB in San Isidro follows Ord. 950 and the heights plan, not yet digitized.

Caveats:
- The road match uses the nearest OSM street within 30 m. Road widths exist only for metropolitan roads.
- "Different zone" includes parks or facilities on one side; the map ranks streets by buildable-vs-buildable conflicts.

## Next steps for the prototype

1. Encode the ATN II tables (Ord. 1015) as data, and get Ord. 1076 from El Peruano to check for modifications.
2. San Isidro: transcribe Ord. 950 and digitize the 2024 heights plan, georeferenced to the IMP blocks.
3. Lot layer: none from the IMP for these districts. Options are building footprints (OSM or Microsoft) as a stand-in, San Isidro's district cadastre, or a transparency-law request.
4. Ask the IMP (transparency law) for the license or terms of use of the ArcGIS layers before publishing a public tool.

## Update: rules engine and prototype (2026-12-07)

- `data/rules.json` holds the encoded rules, with a source for each value:
  - ATN II: Ord. 1076-MML Cuadros 01–02. These replace the Ord. 1015 tables, which the first map used.
  - San Isidro: RIN Ord. 523-MSI plus the IMP 2024 heights plan, digitized in `data/si_alturas_2024.geojson`.
  - Magdalena ATN III: Ord. 950-MML and Ord. 031-MDMM.
- `scripts/engine.py` assigns the rulebook by location, not by district: Magdalena is split ATN II / III / IV, and its ATN III sector matches the heights plan coverage at 90%. It estimates heights for a 300 m² reference lot.
- Boundary result: 74% of boundary points fall under a different rulebook on each side. 13% differ by 2 floors or more (Ramírez del Villar, Aramburú, Javier Prado, Salaverry).
- Still missing:
  - San Isidro interior heights (Ord. 212-MSI plan); shown as labelled estimates.
  - Miraflores and San Borja rules.
  - A lot layer.

## Update 2026-12-08 — Jesús María and Magdalena district rules

**Jesús María.** Ord. 466-MDJM repealed the contravening parts of the 2007–2014 district ordinances (241-MDJM included), so heights and lots follow Ord. 1076-MML. Ord. 586-MDJM (El Peruano 28/06/2019) adds:
- Setbacks of 5 m on avenues and 3 m on streets (art. 4). These feed r in 1.5(a+r).
- Colindancia on **normative** heights: the average of own height and the adjacent lot's height, at 3 m per floor rounded down (arts. 3.6, 10, 12). It does not apply at the rear or on heritage lots. The tool computes it from data, e.g. an RDM at 6 floors next to a CZ at 17 gives up to 11.
- Rooftops: one level of up to 3 m, set back 3 m, covering at most 40% (art. 8).
- Corner lots: −5% open area. Parking: +5% visitor spaces, 5% bike spaces.

**Magdalena del Mar.** Rules come from Ord. 031-MDMM and amendments.
- Setbacks of 5/3 m (art. 12.2); in consolidated zones the consolidated setback applies (art. 12.3).
- Colindancia with an *existing* taller building applies in all sectors I–IV (art. 8.1.2), so ATN II Magdalena also has it. The earlier note saying ATN II had no such rule was wrong.
- Rooftops up to 45% (art. 9.2).
- Lot tolerance of 10% (020-MDMM art. 18): a 140 m² lot qualifies for a 150 m² row.
- Minimum flats (018-2018-MDMM): 70/50/40 m².
- Construction hours (219-2024-MDMM): Mon–Fri 8–17, Sat 8–12.

**Boundary re-run.** Sampled 29.6 km. A gap of ≥2 floors appears at 15% of points; heights are known on both sides at 41%.

**Open.**
- Ord. 1076 Anexo 4 (district specifications) was not found.
- Without lot data the tool can't tell side adjacency from rear adjacency.
- Existing-building colindancia (SI, Magdalena) needs building heights.
- Pueblo Libre 485-MPL is unread.

## Update 2026-12-08 — three-district corners and the San Isidro / Magdalena line

The script is `scripts/tripoints.py`, which writes `data/tripoints.json` and `data/tripoints_summary.csv`.
- There are 17 points where three districts meet in the zoning extent. 15 of them have at least 2 coded districts.
- The analysis uses a 250 m circle around each point. Lots in different districts within 30 m of each other count as facing.

**No zoning polygon crosses a district line.** The IMP drew zoning and districts consistently, so every conflict comes from the rules, not from bad geometry.

**Largest gaps.**
- On Calle Clement X, Magdalena CZ (up to 10 with the housing bonus) faces San Isidro RDB (3). Clement X is the San Isidro–Magdalena line itself.
- On Jirón Amazonas, Pueblo Libre CV (6) faces Magdalena RDA (15), a 9-floor gap.

**Same label, different heights.** At the SI / MAG / JM corner, CZ allows 25 floors in Jesús María, 10 in Magdalena and 7 in San Isidro.

**Same avenue, different formula heights.** On Av. Brasil and Av. Salaverry, 1.5(a+r) differs by side because only SI, JM and MAG carry r = 10. For Lince, Pueblo Libre and Breña, r = 0 because their setbacks are missing (a minimum).

**Neighbour rule across district lines.** Ord. 586-MDJM is silent on whether a neighbour in another district counts toward Jesús María's colindancia.

**The boundaries themselves.**
- The IMP district layer marks every boundary as "REFERENCIAL".
- El Comercio (21 and 26/07/2015) reported an IMP proposal for 42 disputed blocks: 33 to San Isidro and 9 to Magdalena, along Clement X, Bilbao, Rocca de Vergallo, Alberto del Campo, Monteagudo, Pezet, Juan de Aliaga, Del Ejército and Malecón Bernales.
- Magdalena said it would reject the proposal and claims up to Av. Salaverry.
- Our district layer follows that proposed line. We found no law approving it. The current framework is Ley 31463 with D.S. 127-2022-PCM.

**What-if: zones within 300 m of the San Isidro–Magdalena line under the other district's rules.**
- 138 zones have a computable height; 41 of them change.
- The heights plan gives the same base height on both sides. The changes come from RIN 5.2 (step-down for small lots) on the San Isidro side and from the Ord. 950 housing bonus (CZ up to 10) and the 10% lot tolerance on the Magdalena side.

## Update 2026-12-09 — buyer traffic light, social housing (VIS) and neighbourhood impact

**Social housing (VIS), Ord. 2361-2021-MML** (El Peruano 20/06/2021; read in full, file `data/raw/vis/o2361.txt`).
- **Where it applies:** the whole province except ATN III (art. 1). The exceptions are DAET receptor lots and sectors set by the district.
- **Multifamily heights (art. 6.4):**
  - RDM and VT: 7 floors on a street, 9 facing a park or an avenue of 20 m or more.
  - RDA, RDMA and OU: 1.5(a+r) on any street.
  - Conjuntos residenciales in RDM: 7 / 9 / 11 floors on lots of 450 / 600 / 1000 m².
- **Other rules:**
  - Parking: 1 space per 3 units (art. 5.2).
  - At least 50% of the saleable area must be VIS (art. 5.3).
  - The VIS height can't be used by neighbours for colindancia (art. 6.4).
  - It doesn't apply in declared high-risk zones (art. 2.2 c).
- **Ord. 2451-2022** covers the Historic Centre only, so it isn't encoded.
- **Legal history**, taken from the Constitutional Court's own text (Exp. 00001-2024-PI/TC):
  - DS 010-2018-VIVIENDA, as amended by DS 012-2019 and DS 002-2020, let the housing ministry set VIS heights.
  - The 2023 rulings (Exp. 00001-2021-PCC and 00004-2021-PCC) held that zoning and height are exclusive municipal powers and annulled parts of that decree.
  - DS 006-2023-VIVIENDA (13/09/2023) repealed the decree.
- **Contraloría 2025 findings:** taken from the press (La República, RPP, Gestión), not from the report itself, so they appear only in the history text.
- **VIS price cap:** sources disagree (S/ 136k vs 160k), so no number is encoded. The tool tells buyers to check the current cap with Fondo MiVivienda.

**Traffic light.** The buyer view now shows a ladder: base rules, bonus, VIS (only if the project is VIS), and the Jesús María neighbour rule. Each step comes with the document that proves it.
- Green: within the base rules.
- Amber: legal only through a named route.
- Red: above every route encoded.
- In ATN III (San Isidro, Magdalena III–IV), a VIS building above the zoning gets a warning: Ord. 2361 doesn't apply there, and licences issued under the 2018–2020 rules face annulment or lawsuits.
- The page accepts shareable links: `?p=lon,lat&f=floors&lot=&w=&vis=1&park=1`.

**Impact card.** Compares a building at the base height with the advertised one: flats, residents, cars and water. All values are estimates with stated assumptions:
- flats of 70 m²;
- 80% of floor area saleable;
- open area from the ordinance table, or 30%;
- 3 people per flat (Ord. 2361 art. 6.2);
- 1 car per flat;
- 155 L per person per day (RNE IS.010 as modified on 12/04/2025, temperate climate).

**Soil.** The card shows the CISMID soil zone at the pin. In zones III–V it asks for the soil study (EMS) and the structural design report. Parts of Magdalena's cliff-top RDA strip sit on zones IV–V.

## Update 2026-12-09 — sources for real-estate projects

- **Urbania / Adondevivir:** automated requests get HTTP 403 (bot protection). We did not try to get around it. Their ads would also add defamation and personal-data risk.
- **Nexo Inmobiliario (CODIP):** robots.txt allows crawling, but the terms of use, section 3.2, expressly ban scraping. Not imported. A data agreement with CODIP/ASEI would be the route.
- **Building permits:** none of the three municipalities publishes them as open data. Transparency requests (Ley 27806) are drafted in `solicitudes/`. They ask for 2015–2026 permits (floors, units, type, approver, VIS, status), completion certificates, approved anteprojects since 2024, and, for San Isidro, permits facing annulment or lawsuits.
- **OSM buildings:** fetched through the maps.mail.ru Overpass mirror (overpass-api.de reset the connection; kumi's database was down). Script `scripts/osm_buildings.py`, raw file `data/raw/osm/buildings.json`, per-building table `data/osm_buildings_study.csv`.
  - 8,442 buildings in SI, JM and MAG.
  - Only 7–9% have a floor count or height, covering 14–22% of building footprint.
  - At least one tagged building in 315 of 1,392 blocks; 184 tagged buildings have 8+ floors.
  - Only 5 construction tags.
  - Useful as partial evidence of existing tall buildings for the SI/MAG neighbour rule, never as proof that none exist. Not usable as a project inventory.

## OSM heights hint (2026-12-09)

- `build_app_data.py` exports `osm`: 1,076 buildings with a floor count (building:levels, or height/3), 1–80 floors, within 300 m of the three districts. It also exports `osm_cov`, the share of buildings with a floor count: MAG 7.5%, JM 8.0%, SI 9.0%.
- Buyer view, SI and Magdalena only: when a mapped building within 30 m is taller than the base norm, the app shows a route "Colindancia con un edificio existente". It uses min(neighbour, floor((own+neighbour)/2)), citing RIN 523-MSI art. 6.1/6.3/6.8 and Ord 031-MDMM art. 8.1.2. The route is flagged "sin verificar": the app cannot tell whether the lot actually adjoins that building.
- Jesús María: the colindancia rule is normative (it compares zoning, not existing buildings), so the app does not compute this route there and explains why in the neighbour card.
- Neighbour view: a card "Edificios altos mapeados cerca" lists up to 6 buildings within 250 m that are taller than the norm, each with a link to OSM, plus a coverage caveat.
- Map: thin building outlines from zoom 15. Attribution: © OpenStreetMap (ODbL).
- Limits: volunteer data; heights are not verified; a building missing from the map proves nothing.

## Open satellite height datasets: validation (2026-12-10)

Both datasets were tested against the OSM buildings that have a floor count (679 inside the three districts). That OSM sample leans towards tall buildings. Script: `scripts/heights_validate.py`; output: `data/heights_validation.csv`. Clips are stored in `data/raw/heights/`.

**3D-GloBFP** (Che et al. 2024; heights for 2020; CC BY 4.0; tile 261 from figshare)
- 37,933 building footprints inside the three districts; the tallest is estimated at 20 floors.
- 493 buildings matched to OSM. Mean error 2.8 floors; 53% within ±2 floors; correlation 0.56.
- Median estimate by actual height band:

| Actual floors (OSM) | Median estimate |
|---|---|
| 1–3 | 3.4 |
| 4–5 | 4.3 |
| 6–8 | 5.9 |
| 9–12 | 7.3 |
| 13–20 | 7.8 |
| 21+ | 11.0 |

- Using "estimate ≥ 8 floors" to flag towers catches 54 of 119 buildings with 8+ floors, with 27 false alarms.
- Calling a building "low" (≤ 3 floors) is right about 60% of the time.

**GlobalBuildingAtlas GBA.Height** (Zhu et al. 2025; 3 m raster, about 2019; CC BY-NC 4.0)
- Tile `-77.2_-12.0_-77.0_-12.2`, taken from TUM's 50 GB zip with HTTP range requests.
- Footprint maximum: mean error 4.8 floors; 21+ floor buildings get a median of 3 floors; 151 of 237 buildings with 8+ floors come out ≤ 3.5 floors. Worse than 3D-GloBFP everywhere except 1–3 floor buildings (95% within ±2).

**Georeferencing is fine.** Some San Isidro financial-centre towers come out at 35–57 m in both datasets.

**Two causes of the misses:**
- Both models underestimate high-rise buildings.
- Both date from 2019–2020. Many 20–30 floor towers with recent OSM IDs show near-zero heights, so they were probably built after 2020.

**Decision:** neither dataset is used for floor counts, colindancia or the "tall buildings nearby" card.

**IMP `Altura_de_Edificaciones/FeatureServer/10`:** 9,152 buildings with AGL height. The fields look like telecom building data. It covers only a 3.5 × 2 km area around lon -77.03 to -76.99, lat -12.15 to -12.135 (Surquillo/Miraflores), with nothing in the study area. Licence unknown.

## Floor-count mapping campaign (2026-12-10)

- `scripts/mapping_tasks.py` ranks the 7,347 OSM buildings that have no floor count:
  - It skips roofs, garages, sheds and anything under 40 m².
  - **Priority 1:** 3D-GloBFP estimate of 15 m or more, or footprint of 600 m² or more in a zone that allows 8+ floors.
  - **Priority 2:** estimate of 10 m or more, or footprint of 400 m² or more, or footprint of 200 m² or more in a zone that allows 6+ floors.
  - Result: 1,180 priority 1, 2,495 priority 2, 3,672 priority 3.
  - The satellite estimate is used only for ranking and is not written to any output.
- Outputs:
  - `app/public/data/osm_todo.json`: 1.7 MB, about 230 KB gzipped; lazy-loaded by the app.
  - `data/mapping/summary.json`: merged into data.json as `mapping`.
  - `data/mapping/maproulette_pisos.geojson`: 3,675 line-delimited tasks.
  - `data/mapping/calles_prioritarias.csv`.
  - `data/mapping/GUIA.md`: organiser guide (OSM Organised Editing Guidelines, counting rules, StreetComplete, MapRoulette).
- App:
  - New "Mapear" tab: progress by district, the selected building, how to help, how to count, the 15 priority streets.
  - Untagged buildings are outlined by priority; zoning colours fade while this tab is open.
  - Every view has an "Edificio" row with a link to the iD editor, with the building pre-selected and `#CuantosPisosLima` filled in.
  - Each building also offers a link to leave an OSM note.

## Posibles edificios nuevos desde 2022 (2026-12-11)

**Fotos de calle.** Panoramax no tiene ninguna foto en los tres distritos (la API sí responde: hay fotos de 2015 en el sur de Lima). Mapillary exige un token de cliente incluso para consultar cobertura; no se usó. Google Street View queda fuera: sus términos prohíben derivar datos para OSM.

**Sentinel-2 (10 m).** Escenas sin nubes sobre el área: 2022-04-05 y 2026-04-14 (misma estación y casi el mismo sol, azimut 50°, elevación 56°), más 2026-01-04 y 2026-06-13 para confirmar. Las escenas de 2022 en invierno o de la órbita de S2B cubren solo ~30% del área (borde de franja), así que no se usaron.

- *Cambio*: píxeles con el 3% de mayor cambio de color en abril y también en enero de 2026, sin parques, canchas ni mar, en bloques de 400 m² o más. Las canchas (pasto ↔ tierra) y la playa eran la mayoría de las alarmas antes de excluir vegetación y agua.
- *Sombra nueva*: oscuro en abril y junio de 2026, no oscuro en abril de 2022 (con 10 m de tolerancia), con cambio del lado del sol.
- ¿Se ven las sombras? En abril 2026, en el lado de sombra de los edificios con pisos en OSM hay 17% de píxeles oscuros para 15+ pisos (6% del lado del sol), 6% para 10–14 pisos y casi 0 para 1–6 pisos. Se ven las torres; los edificios de ~10 pisos casi no.
- Prueba: de 26 obras marcadas en OSM, 7 tienen una alarma de cambio a ≤10 m (27%), contra 4,4% de los edificios grandes al azar. Las dos torres de 28 pisos agregadas a OSM hace poco (way 1564169658 y 1298531700) aparecen como sombra nueva. Tres edificios de 11 pisos en Jesús María, también recientes en OSM, no se detectan. De 52 torres antiguas (≥25 m ya en 2020), solo 3 tienen alarma.

Resultado: 12 posibles torres nuevas y 29 cambios grandes, uno por edificio; 40 apuntan a un edificio de OSM; 32 aún sin pisos, que pasan a prioridad alta (sombra) o al menos media (cambio). Se publican solo los puntos y el tipo de alarma, nunca una altura. Sirven para decir dónde ir a contar; el conteo se hace en la calle.

## Fotos de calle de Mapillary (2026-12-11)

- Ubicaciones descargadas con la API (token de cliente): unas 700.000 fotos dentro de los tres distritos (40 m de margen), de 2007 a noviembre de 2026, la mayoría de 2016, 2019, 2022 y 2024; 82.000 son panorámicas 360°.
- Una foto sirve para un edificio si está a 40 m o menos y mira hacia él (60° como máximo), o si es panorámica. Con eso, 7.434 de 7.762 edificios sin pisos (96%) y 1.160 de 1.186 de prioridad alta tienen foto.
- Elegir la más reciente daba fotos malas: la de la torre de 28 pisos (way 1564169658) estaba tapada por un estacionamiento de bicicletas. Ahora se ordena por fecha, ángulo, distancia (12–35 m) y el `quality_score` de Mapillary, pedido para los 6 mejores candidatos de cada edificio. En una muestra de 8 edificios de prioridad alta, 6 fotos muestran bien la fachada; las panorámicas abren apuntando al edificio con el parámetro `x` del visor (no se pudo comprobar sin navegador con sesión).
- El enlace al editor ahora pone las opciones después de `#`: openstreetmap.org solo pasa a iD los parámetros del hash (`hashtags`, `comment`, `photo_overlay`, `photo`), según `app/assets/javascripts/edit/id.js.erb`. Antes, `hashtags` y `comment` iban en la consulta y probablemente se perdían.

## Heights in the 3D model: Google Open Buildings 2.5D Temporal (2026-12-27)

Year 2023, CC BY 4.0, one pixel every 0.5 m (resolves about 4 m), heights capped at 100 m. Each building takes the median of the pixels inside its outline. `python scripts/enrich_city_tiles.py --check` compares it with 997 buildings that have counted floors:

| Counted floors | Within 2 floors |
|---|---|
| 1–3 | 86% |
| 4–5 | 79% |
| 6–8 | 38% |
| 9–12 | 32% |
| 13–20 | 27% |
| 21+ | 10% |

- Overall 60% within 2 floors, mean error 3.6. Counted buildings lean tall; weighted to the city's own mix it is about 75%.
- Of six readings of the raster the median was the best. A higher percentile helps towers and spoils houses.
- Marking buildings whose upper tenth reaches 24 m catches 320 of 355 with 8+ floors, and also 134 of 642 lower ones. These are the ones to count first (2,623).
- Coverage in the 3D city: 1,001 counted, 37,673 estimated and 506 unknown. Before: 6,910 known and 31,269 unknown.

**Decision:** used to draw buildings and to choose what to count first, always labelled as an estimate. Not used for colindancia or the "tall buildings nearby" card, and never written to OpenStreetMap.
