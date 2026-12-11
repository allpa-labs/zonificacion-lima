# Data sources for a "densification pressure" simulation: San Isidro, Jesús María, Magdalena del Mar

Research date: 2026-12-11. Web research only.

**How to read the labels**
- **[V]**: I read the figure myself in the source (the PDF or page text, or a downloaded file).
- **[S]**: the figure comes from a search-engine summary or a news article. I could not open the primary page (it blocked bots, or I didn't get to it). Check it before you cite it.
- **[I]**: my own inference or arithmetic. It is not a published figure.

On scraping: several sites returned bot protection (gob.pe returned 418, the PUCP thesis repository has an Anubis challenge, lpderecho.pe and humdata.org web pages returned 403). I did not try to get around any of them. Where I needed metadata, I used official APIs or direct file links instead.

---

## 1. Population and households by block or census tract

| Source | What exists | Format and access | Licence | Usability |
|---|---|---|---|---|
| **INEI Censo 2017, REDATAM** (https://censos2017.inei.gob.pe/redatam/) | INEI says the 2017 census REDATAM goes down to **manzana** level in urban areas (population and dwelling/household variables) [S: INEI press notes np_53_2020, Lib1539]. | An interactive web query tool. You build cross-tabs and export tables. The Portal URL I tested shows a sign-in form [V]. INEI does not publish **manzana geometry** with census codes as an open download (none found). | No explicit open licence. It is official public statistics, so cite "INEI, Censos Nacionales 2017". | **Usable with caveats.** You can get counts per manzana code, but joining them to your manzana polygons needs INEI's census manzana codes, and those don't match IMP/MML or cadastral block IDs. Exporting by hand for three districts is feasible. Automated scraping is not appropriate. |
| **INEI "Planos estratificados de Lima Metropolitana a nivel de manzanas 2020"** (https://www.inei.gob.pe/media/MenuRecursivo/publicaciones_digitales/Est/Lib1744/libro.pdf) | Manzanas classified into 5 per-capita **income strata** (Alto, Medio Alto, Medio, Medio Bajo, Bajo), built from Censo 2017 and ENAHO 2017-2018. It has a chapter each for Jesús María, Magdalena del Mar and San Isidro [V: table of contents]. | A 62 MB PDF of maps. No population counts per manzana, no GIS layer [V]. | Official publication, no open licence. | **Usable with caveats** as context, for example to choose car-ownership rates by stratum. It would need digitising from the PDF. |
| **INEI Censos Nacionales 2025** | INEI published the national total (34,157,732, with 4.25% omission) and says it released results for all 1,892 districts in July 2026 [S: gob.pe INEI notes 1399446 and 1417313]. citypopulation.de lists district totals, attributed to INEI: San Isidro 65,333 (2017) → 73,401 (2025); **Jesús María 77,955 → 105,776**; Magdalena del Mar 61,656 → 82,146 [V on citypopulation.de; **not checked against INEI**]. The same site says 2017 figures are "not adjusted for underenumeration". | INEI's district PDF link (sistemas.inei.gob.pe/.../Presentacion_resultados.pdf) returned 404 when I tried it. Whether 2025 manzana-level data or a REDATAM exists is **unknown**. | Official. | **Priority to obtain.** The +36% for Jesús María is very relevant to the Salaverry/San Felipe question. Confirm the numbers with INEI before publishing. |
| **Meta / Data for Good HRSL, Peru 2020** (HDX: https://data.humdata.org/dataset/peru-high-resolution-population-density-maps-demographic-estimates) | ~30 m gridded population, total plus age/sex layers [V via the HDX CKAN API: files `per_general_2020_geotiff.zip`, `per_general_2020_csv.zip`, etc.; last modified 2022-08-26]. | GeoTIFF and CSV. | **CC BY** (licence field in the HDX API) [V]. | **Usable.** It is a model (census totals spread over detected buildings), not observed counts per block. Good for allocating district totals to blocks. |
| **WorldPop, Peru 100 m** (https://data.worldpop.org/GIS/Population/Individual_countries/PER ; Global 2015-2030 R2024B) | 100 m constrained and unconstrained population grids. | GeoTIFF. | **CC BY 4.0** (WorldPop release statement for the LAC 100 m data) [V via search snippet of release_statement_v1.pdf]. | **Usable.** Same caveat as HRSL (modelled). |
| **GHS-POP (EU JRC)** | 100 m global population grid, 1975-2030 epochs. | GeoTIFF. | I believe it is CC BY 4.0 [I: not checked in this session]. | Likely usable. Coarser than HRSL in dense high-rise areas. |

**What's missing:** there is no openly licensed, georeferenced census-block layer with population or household counts for Lima. Household counts at block level need REDATAM plus a crosswalk you build yourself.

---

## 2. Car ownership, trip rates, modal split, peak share

### JICA, *Data Collection Survey on Urban Transport for Lima and Callao Metropolitan Area*, Final Report (2013; person-trip survey 2012)
English volume 1: https://openjicareport.jica.go.jp/pdf/12087516_01.pdf. Spanish volume: https://openjicareport.jica.go.jp/pdf/12087508.pdf. All figures below are **[V]** from the PDF text.
- Sample: 22,704 households surveyed (1% invalid), 86,826 persons. Expansion to the study area.
- **Vehicle ownership** (Table 3.8): **204 private cars per 1,000 households**, 52.9 per 1,000 persons. 17% of households own one or more cars. Figure 3.7 (map by district) says "In the central area, more than 30% of households own one or more cars", against less than 10% in the suburbs. District values appear only as a map. **Car ownership by income** (Figure 3.6): 93% of households earning more than S/ 9,000 a month own a car, 66% at S/ 3,400-9,000, 40% at S/ 2,701-3,400.
- **Trip rate** (Table 3.9): 2.4 trips/person/day across the study area. **Central area: 2.7 (2.2 excluding walking)**. Other areas: 2.3. By stratum (Figure 3.10, all trips / motorised): A 3.1 / 2.7, B 2.3 / 2.3, C 1.8 / 2.2… (chart labels are partly ambiguous in the text extraction; read the chart before citing). By car ownership (Figure 3.11, all / motorised): no car 2.2 / 1.6; one car 3.0 / 2.5; two or more cars 3.6 / 3.4.
- **Modal split, 2012** (Table 3.11, share of all trips): walk 24.3%, bicycle 0.3%, motorcycle 0.5%, **private car 15.2%**, mototaxi 5.9%, **taxi 2.6%**, colectivo 1.5%, combi 17.4%, minibus 24.8%, bus 5.6%, BRT 1.2%, train 0.3%. Total 22.3 million trips/day.
- **Peak-hour share** (section 3.2.6): the peak hour is 7:00-8:00. It carries **15.2% of all daily trips** and **14.4% of motorised trips**.
- Travel-speed survey, May 2012: morning-peak speed below 20 km/h on Av. Brasil (Plaza Bolognesi – Ejército), Av. Javier Prado (Brasil – Vía Expresa, outbound), Av. Arequipa, La Marina and others.
- **Licence:** JICA reports are free to download. JICA Library says reports may be copied "pursuant to the Copyright Law". JICA's general site policy forbids reuse beyond personal use [S]. There is no open licence. **Citing the figures with attribution is fine. Do not redistribute the PDFs or tables wholesale.**
- **Usable with caveats:** the data is from 2012 (14 years old) and published only at study-area or central-area level. District figures exist only as maps.

### Lima Cómo Vamos, *Encuesta 2024, Reporte urbano de percepción ciudadana, Edición 14*
https://www.limacomovamos.org/wp-content/uploads/2025/01/EncuestaLCV2024.pdf. All figures **[V]** from the PDF.
- Fieldwork by DATUM, 21 Nov – 1 Dec 2024. n = 1,122 adults (18+). Margin of error ±3.0% for Lima and Callao, **±6.6% per sub-region**. "Lima Centro" is one sub-region (the three districts fall within the central area; check the district list on p. 6).
- **Main mode for work trips:** combi/coaster 32.1%, bus 24.8%, walk 9.8%, **own car 7.0%**, mototaxi 5.7%, Metropolitano 3.6%, colectivo 3.2%, Metro 3.0%, own motorcycle 2.8%, ride-hail taxi 2.5%, bicycle 2.4%, street taxi 2.3%, corredores complementarios 0.6%.
- **Lima Centro, work trips:** **own car 16.9%**, combi 15.9%, bus 29.4%, walk 17.0%, ride-hail taxi 5.6%, street taxi 5.4%, bicycle 4.5%, Metropolitano 2.6%.
- **By socioeconomic level, work trips:** own car 44.9% at level A, 15.8% at B, 3.8% at C.
- Gives no trip rates, peak shares or household car ownership. It reports mode by trip purpose, from a perception survey.
- **Licence:** no open licence stated. Citing with attribution is normal practice.
- **Usable with caveats.** It is a 2024 cross-check on mode share, but the sample for Lima Centro is small.

### Vehicle registrations by district: SAT Lima, "Vehículos afectos al Impuesto al Patrimonio Vehicular"
Dataset: https://www.datosabiertos.gob.pe/dataset/informaci%C3%B3n-tributaria-y-de-infracciones-de-tr%C3%A1nsito-administrada-por-el-sat-de-lima. **Licence: Open Data Commons Attribution License** [V]. Quarterly XLSX files, 2014 – Q1 2023.
- One row per vehicle, with pseudonymous owner IDs and **owner's fiscal district**, vehicle class, year, and SUNARP first-registration date [V].
- From the Jan-Dec 2022 file (214,511 rows), counting cars, SUVs and pickups owned by natural persons or conjugal partnerships: San Isidro 3,215; Jesús María 2,742; Magdalena del Mar 2,471; for comparison Miraflores 4,858 [V, my own count].
- **Caveat [I]:** the vehicle-property tax only applies during the first years after SUNARP registration (3 years under the Ley de Tributación Municipal, from my knowledge; check this). So the file counts **recent purchases, not the whole fleet**. The fiscal domicile is also not always where the car is kept.
- **Usable with caveats** as a relative index of car ownership across districts, not as an absolute number.

### Other candidates
- **ATU Plan de Movilidad Urbana (PMU) 2022-2042 mobility survey:** 22,000 surveys (6,000 household, 6,000 intercept, 10,000 on board), fieldwork 8 Aug – 7 Sep 2023 [V: El Peruano, 10/08/2023, https://www.elperuano.pe/noticia/220295]. **I did not find published results or microdata.** If it is released, it would replace JICA 2012. Ask ATU through an access-to-information request (Ley 27806).
- **ENAHO (INEI):** household microdata include vehicle ownership and are freely downloadable. It is representative for Lima Metropolitana, not per district [I: from my knowledge; not checked in this session].
- **MTC fleet statistics:** department level only (not checked in this session).
- **SUNARP:** no open registration dataset by district found.

**What's missing:** there is no current, district-level, openly licensed figure for car ownership or trip rates. The defensible choice is JICA 2012's central-area values, cross-checked against LCV 2024 for Lima Centro and SAT district ratios.

---

## 3. Trip-generation rules for residential buildings in Peru (EIV)

- **Ordenanza 2087-MML (13/04/2018)** regulates Estudios de Impacto Vial in Lima Metropolitana. Art. 7.1.2 covered **"Edificios multifamiliares, con más de 10 pisos"** [V: quoted in the Indecopi resolution below]. The MML TUPA (Ordenanza 1874-MML) also asked for an EIV as requirement 5 of a Modalidad C building licence, for multifamily housing of more than 5 floors or 3,000 m² built area [V].
- **That requirement no longer applies to housing.** **Resolución 0530-2025/CEB-INDECOPI (21/11/2025)**, confirmed by **Resolución 0252-2026/SEL-INDECOPI (5 June 2026)**, declared it an illegal bureaucratic barrier: under the TUO of Ley 29090 and the RNE, multifamily projects are not required to submit an EIV [V: resolution PDF, https://img.lpderecho.pe/wp-content/uploads/2026/06/Resolucion-0252-2026-SEL-Indecopi-LPDerecho.pdf]. According to Cuatrecasas, an extract was published in El Peruano on 27 June 2026 with **general effects**, in force from 28 June 2026 [S: https://www.cuatrecasas.com/es/latam/art/se-declara-barrera-burocratica-ilegal-exigir-estudio-impacto-vial-viviendas-multifamiliares].
- **The RNE still requires an EIV for some building types** (as listed in the resolution) [V]: large and medium industry; shopping centres, markets, self-service stores, galleries and fuel stations; corporate or office buildings over 5,000 m² of useful area (A.080); community services over 500 people (A.090); recreation and sports (A.100); bus terminals. A.070 commercial rules also call for a technical study when a project has 300 or more parking spaces with access onto the primary or metropolitan road network [V].
- **Trip rates:** **neither Ord. 2087 nor the RNE prescribes trip-generation rates** (none found). A PUCP thesis abstract ("Los estudios de impacto vial y el tráfico generado en la ciudad de Lima", http://hdl.handle.net/20.500.12404/9407) says MML "does not indicate a methodology". Comparing 4 EIVs, it found the best fits came from regressions on number of parking spaces and built area [S: search summary of the abstract; the repository is bot-protected].
- **ITE Trip Generation Manual:** this is what Peruvian EIVs usually cite [I: common practice, and the UNI and UPC theses found both use ITE methods]. It is proprietary, so don't republish its tables. One public agency table: Palm Beach County, FL, using ITE **12th edition** [V: https://discover.pbcgov.org/engineering/traffic/PDF/Traffic%20Documents/Trip-Generation-Rates-ITE-12th-Edition.pdf, updated 4 May 2026]:
  - LUC 221 Multifamily Mid-Rise (4-10 storeys), not close to rail: 4.46 vehicle trips/dwelling/day; **AM peak 0.38 per dwelling** (23% in / 77% out); PM peak 0.38.
  - LUC 220 Low-Rise: 6.21/day, AM 0.41, PM 0.52.
  - LUC 222 High-Rise is not in that table.
  - Caveat [I]: these are US suburban rates, where car ownership is about 1.5-2 cars per household. Lima had 0.204 cars per household (JICA 2012), so they will badly overstate Lima trips unless adjusted. ITE does publish "Dense Multi-Use Urban" settings, which are closer.

**Usability:** the legal facts can be cited as they stand. ITE rates are fine as an upper bound, with a citation. **What's missing:** no Peruvian trip rates for housing are published. A local rate has to be built from JICA or ATU survey data (see the worked example in the recommendation).

---

## 4. Road capacity

- **HCM base saturation flow: 1,900 passenger cars per hour of green per lane** [V: FHWA HPMS Field Manual, Appendix N, https://www.fhwa.dot.gov/ohim/hpmsmanl/appn5.cfm]. The same appendix gives default green ratios when none are known: **g/C = 0.45 for arterials and 0.40 for collectors**, with an urban peak-hour factor of 0.92 [V].
  - So rough signalised capacity is 1,900 × 0.45 ≈ **855 pc/h/lane on arterials** and 1,900 × 0.40 ≈ **760 pc/h/lane on collectors**, before adjusting for buses, parking or turns [I].
  - Field context: one DC study measured 1,559 veh/h/lane against the 1,900 default. HCM7 uses 1,750 for urban areas under 250,000 people [S].
- **Peru:** the MTC Manual de Carreteras DG-2018 (RD 03-2018-MTC/14) covers highways and leans on HCM. I found no official Peruvian manual of urban arterial capacity [S]. JICA 2012 notes that low speeds on Lima arterials come from bus stops, intersection blocking and local-street spillback, not from lack of lane capacity [V]. That argues for a lower effective capacity on bus-heavy corridors such as Salaverry and Javier Prado [I].
- **Lanes:** I found no official lane inventory for Lima avenues. OSM `lanes=*` is the practical source (ODbL). I couldn't measure its coverage in the three districts because the Overpass mirrors failed during the session. Your right-of-way widths from the Sistema Vial Metropolitano layer can give a lane estimate (for example, carriageway ÷ 3.3-3.6 m) [I].

**Usable with caveats:** use 1,900 × g/C as a documented default and say that it is a default.

---

## 5. Observed traffic data for validation

- **Open counts on Salaverry, San Felipe, Javier Prado or Brasil: none found** on datosabiertos.gob.pe (searched "aforo", "vehicular", "gtfs"), and no MML or ATU count datasets. JICA 2012 lists counts and travel-speed surveys by corridor (VC4 Javier Prado–Brasil, VC19 Av. Brasil), but only as charts in the PDF [V]. Past EIVs are not published online systematically.
- **INEI "Avance coyuntural del flujo vehicular" bulletins:** national toll-plaza index (PROVIAS). No use for Lima avenues [S].
- **TomTom Traffic Index:** city level only. Figures for Lima 2025 conflict across outlets: Forbes Perú reports **5th worldwide, 17.2 km/h average speed (17.9 in 2024), morning peak 13.9 km/h** [V: https://forbes.pe/actualidad/2026-01-22/lima-fue-la-ciudad-con-mayor-trafico-vehicular-del-mundo-en-el-2025/]. Other outlets give different numbers (for example, 195 hours lost) [S]. The TomTom page (https://www.tomtom.com/traffic-index/city/lima/) did not render for me. It is proprietary: cite the headline figure and nothing more. **Not usable** for street-level validation.
- **Waze for Cities and Google traffic:** these are partnership or proprietary data shared with government partners under agreements, not openly licensed. Uber Movement was discontinued [I: from my knowledge; not checked in this session]. **Not usable** for an open map.

**What's missing:** any open street-level count. This is the biggest validation gap. Options: an access-to-information request to MML (Gerencia de Movilidad Urbana) or ATU for counts on these corridors, or your own manual counts published as open data.

---

## 6. Water and sewer

- **SEDAPAL capacity or saturation by sector or district: no public dataset found.** SEDAPAL plans through a 20-year Plan Maestro Optimizado [S: Gestión]. On datosabiertos.gob.pe, SEDAPAL publishes only "Caudal tratado de aguas residuales" and "Listado de proyectos activos" [V: search listing].
- **Factibilidad:** a PUCP thesis on water reuse says SEDAPAL cannot grant water and sewer factibilidad in some areas because main collectors are hydraulically collapsed. It does not name these districts [S].
- **News (flag as news, not data):** in August 2019 Perú21 reported that SEDAPAL warned of possible shortages in parts of **San Isidro** and Surco, and that San Isidro councillors proposed suspending building licences. It also reported per-capita use of 477 L/day in San Isidro. A later Perú21 headline says SEDAPAL denied any shortage [S]. El Comercio lists San Isidro and Magdalena among the districts with over 99.9% of dwellings connected [S]. **I found no reporting that links pressure problems to densification in Jesús María.**
- **Sunass:** national averages of 18 h/day continuity and 20 m pressure (2020). The RNE pressure range is 10-50 m water column [S]. A monitoring centre ("Cami Yaku") exists, but no open district dataset was found.
- **Dotation check:** RNE IS.010 sets multifamily dotation **per dwelling by number of bedrooms**, not per person. Please check this against the norm text before relying on 155 L/person/day [I: from my knowledge, not checked].

**Not usable** as a capacity layer. You can show demand only (new population × dotation) and say plainly that capacity is unknown.

---

## 7. Transit / GTFS

- **No official open GTFS for Lima** (ATU, Metropolitano, corredores) found. The MobilityData catalogue CSV (downloaded today) lists only **Aeroexpreso (Peru)** and Trujillo, nothing for Lima's urban services [V]. Nothing turned up on datosabiertos.gob.pe for "gtfs" [V]. The World Bank catalogue has GTFS for Bogotá and Mexico City but not Lima [S].
- **Plaza Cívica** (with ATU, Ualabee and Google as partners) says it digitised Lima and Callao routes into GTFS, used in Google Maps. It names **no download and no licence** [V: https://plazacivica-web.pages.dev/en/casos/digitalizacion-de-datos-de-transporte-urbano-en-lima-y-callao]. **Not usable** unless they release it.
- **Miraflores municipality, "Paraderos autorizados":** ODbL on datosabiertos.gob.pe [V]. Neighbouring district, but it shows the format exists.
- **OpenStreetMap public-transport route relations** (Metropolitano, corredores): ODbL. Coverage not checked [I].

**Usable with caveats:** OSM stops and routes for a frequency-free "distance to trunk transit" metric. **What's missing:** headways and capacity per route, which would need ATU data.

---

## 8. Precedent tools and studies

- **Chile, SEIM / IMIV** (Ley 20.958; MTT): projects that densify are categorised and must pass an Informe de Mitigación de Impacto Vial before getting a building permit. SEIM is a filing platform for developers using ClaveÚnica. I found no public viewer for residents [S: https://www.chileatiende.gob.cl/fichas/100450-sistema-de-evaluacion-de-impacto-en-la-movilidad-seim]. This is a useful model for cumulative, rule-based mitigation.
- **Build-out and capacity tools:** Envision Tomorrow (open source; used for Austin's CodeNEXT housing-capacity work); UrbanFootprint and SCAG's Scenario Planning Model (transport and environmental indicators); Seattle's zoned development capacity reports [S]. None of them warns residents about street-level congestion. **I found no consumer-facing tool, in Peru or elsewhere, that warns buyers about cumulative densification impact on a street.**
- **Academic work:**
  - Figueroa, Olano & Acosta (2023), "Necesidades urbanísticas versus el boom inmobiliario: los casos de **Magdalena del Mar** y Carabayllo", *Limaq*, **CC BY 4.0**, doi 10.26439/limaq2023.n.6318 [V]. It is qualitative (interviews, real-estate market). Note: one search summary wrongly said it covers Jesús María.
  - PUCP EIV thesis (above).
  - A PUCP microsimulation of a Lima arterial with multifamily buildings under construction (repository bot-protected; road not confirmed) [S].
  - A UCH thesis on the Salaverry–Cádiz–Huiracocha intersection [S].
- **News and real-estate context (flag as news):** El Comercio (2015) on San Felipe residents' complaints about towers of up to 20 floors and parking pressure. Urbania blog posts: towers of up to 25 floors on Salaverry facing Campo de Marte, and the mayor naming San Felipe, Gregorio Escobedo, Salaverry and Huiracocha as growth corridors [S].

---

## Recommendation

**Minimum dataset for a defensible first version**
1. **Supply side:** your zoning polygons, block polygons and road hierarchy, plus your 70 m²/flat and 3 persons/flat assumptions. Make the per-flat values user-adjustable.
2. **Baseline population:** HRSL 2020 (CC BY) or WorldPop (CC BY 4.0), allocated to blocks and scaled to INEI district totals (2017, then 2025 once confirmed with INEI).
3. **Demand chain, using JICA 2012 central-area values with citations:** 2.7 trips/person/day, private-car share 15.2% (study-area average; central area is likely higher, so test a range up to LCV 2024 Lima Centro's 16.9% for work trips), peak-hour share 14.4% of motorised trips.
   - Worked example [I]: 3 persons × 2.7 × 0.152 × 0.144 ≈ **0.18 car person-trips per flat in the AM peak**. Divide by car occupancy (not extracted; check JICA) to get vehicles.
   - That is about half of ITE 221's 0.38 vehicle trips per dwelling. Show the two as a low/high band rather than one number.
4. **Capacity:** lanes from OSM or right-of-way width, × 1,900 × g/C (0.45 arterial, 0.40 collector) from FHWA HPMS Appendix N. Report a volume-to-capacity *increment* ("adds X% to the peak-hour capacity of this segment"), not a predicted congestion level, because you have no baseline volumes.
5. **Water:** demand only (people × dotation). Label capacity as "not published by SEDAPAL".

**Biggest gaps**
1. **No open baseline traffic counts or lane inventory** for Salaverry, San Felipe, Javier Prado or Brasil. Without them you can't say a street "will become heavily congested", only that it gets a given added load. A "warning" claim needs baseline counts: request them from MML or ATU.
2. **Travel behaviour is from 2012.** ATU's 2023 survey results are unpublished. Request them.
3. **No open census-block population or households with geometry.** REDATAM needs a manual export and crosswalk.
4. **No SEDAPAL capacity or factibilidad data** for these districts.
5. **No open GTFS for Lima.**
6. **Legal context changed in 2026:** multifamily projects in Lima no longer need an EIV (Indecopi, general effects). No per-project traffic review now exists, which supports a cumulative tool. Say this carefully and cite the resolution.
