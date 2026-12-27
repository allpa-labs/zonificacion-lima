# Fuentes de datos y licencias

El repositorio incluye solo datos **derivados**: `app/public/data/`, `data/*.json|csv|geojson` y `data/mapping/`. Las descargas originales (`data/raw/`, `data/study/`) no están en git: los scripts las vuelven a bajar.

| Fuente | Qué usamos | Licencia o condición | ¿En el repo? |
|---|---|---|---|
| **IMP – Municipalidad Metropolitana de Lima**, servicios ArcGIS públicos (`services5.arcgis.com/bHvzrGGxW8wP6Utm`) | Zonificación vigente, alturas máximas, áreas de tratamiento normativo, sistema vial y secciones, cambios de zonificación, manzanas, límites distritales | Publicado por el Estado para consulta pública, sin licencia explícita. Citar: “Zonificación y alturas: IMP/MML”. | Solo derivados, en `app/public/data/data.json` |
| **IMP, plano de alturas de San Isidro (feb. 2024)**: https://portal.imp.gob.pe/Recursos/Planos%20de%20Zonificaci%C3%B3n%202024/Web_San%20Isidro%20Alturas%20%20feb%202024.pdf | Digitalizado en `data/si_alturas_2024.geojson` | Igual que arriba | Derivado |
| **CISMID**, microzonificación sísmica de Lima (vía IMP / SIGRID) | Zona de suelo I–V en cada punto | Publicación oficial; citar CISMID | Derivado |
| **Ordenanzas y normas**: Ord. 1076-MML, 950-MML, 2361-2021-MML; RIN 523-MSI; Ord. 586-MDJM; Ord. 031-MDMM; RNE IS.010 (modificada por RM de 12/04/2025) | Reglas en `data/rules.json`, con artículo citado | Las normas legales no están protegidas por derecho de autor (D. Leg. 822, art. 9) | Reglas, sí; PDFs, no |
| **OpenStreetMap** (vía Overpass) | Calles con nombre, edificios con número de pisos, edificios sin pisos | **ODbL 1.0**: © colaboradores de OpenStreetMap. Las bases derivadas (`app/public/data/data.json` en sus capas `osm` y `streets`, `app/public/data/osm_todo.json` y `data/mapping/*`) se comparten bajo ODbL. | Derivados |
| **3D-GloBFP** (Che et al., 2024, *ESSD* 16, 5357–5374; https://doi.org/10.5194/essd-16-5357-2024) | Estimación de altura de 2020. Ordena la prioridad del mapeo y da la altura **estimada** (tono pálido en 3D) de los edificios sin pisos en OpenStreetMap: 6,908 de 7,347, media ponderada por área de las huellas que cubren al menos el 30% del contorno. Frente a los pisos de OSM × 3 m sobreestima los edificios de 1–3 pisos (mediana ×1.6) y subestima los altos (13 o más pisos: ×0.43) | CC BY 4.0 | Sí, derivado: `app/public/data/heights_est.json` (`scripts/fetch_heights.py` descarga, `scripts/build_heights.py` cruza) |
| **Overture Maps** (edificios, calles y áreas verdes; reúne OpenStreetMap, Microsoft y Google) | Huellas que OpenStreetMap aún no tiene, red de calles y verde del modelo 3D | **ODbL 1.0**: © OpenStreetMap, Overture Maps Foundation. Los mosaicos derivados (`app/public/data/city/`) se comparten bajo ODbL | Derivados; `scripts/fetch_overture.py` descarga |
| **Copernicus Sentinel-2 L2A** (vía Earth Search, AWS Open Data) | Fotos de abril 2022, enero, abril y junio 2026 para marcar posibles edificios nuevos (`data/mapping/cambios_satelite.csv`, lista y puntos en “Ayudar”) | Libre y abierto, con atribución: “Contiene datos modificados de Copernicus Sentinel 2022, 2026” | Solo los puntos derivados; `scripts/fetch_sentinel2.py` descarga las fotos |
| **Open Sans Semibold** (Google; glifos de [openmaptiles/fonts](https://github.com/openmaptiles/fonts)) | Letras de los nombres de calles en el mapa (`app/public/fonts/`, solo caracteres latinos 0–255) | Apache 2.0 (`app/public/fonts/OpenSansSemibold/LICENSE.txt`) | Sí |
| **Mapillary** (fotos de calle) | Para cada edificio, el id y la fecha de la mejor foto cercana (`data/mapping/mapillary_cobertura.json`), con enlace a la foto en Mapillary y en el editor de OpenStreetMap | **CC BY-SA 4.0**; su uso para mapear en OpenStreetMap está permitido | Solo ids y fechas; `scripts/fetch_mapillary.py` (necesita un token de Mapillary) descarga ubicaciones, no imágenes |
| **GlobalBuildingAtlas** (Zhu et al., 2025, *ESSD* 17, 6647–6668) | Solo en la validación de `scripts/heights_validate.py` | **CC BY-NC 4.0**: no se redistribuye | No |

## Qué no hacemos

- No copiamos datos de portales inmobiliarios (Urbania, Adondevivir, Nexo Inmobiliario): sus términos lo prohíben.
- No cargamos estimaciones satelitales en OpenStreetMap: su licencia no lo permite y subestiman los edificios altos (ver `notes/data_check.md`).
- No usamos fotos satelitales ni de calle para contar pisos: las de Sentinel-2 solo dicen dónde mirar, y las de Esri, Bing o Google no permiten ese uso. Esri Wayback se enlaza solo para mirar.
- No publicamos datos personales. Los modelos de `solicitudes/` tienen campos en blanco; las copias llenas no deben subirse (`.gitignore` las excluye si su nombre incluye “firmada”, “filled” o “_lleno”).
