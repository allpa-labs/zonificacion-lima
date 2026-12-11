# ¿Cuántos pisos se pueden construir aquí?

Un mapa abierto de la zonificación de **San Isidro, Jesús María y Magdalena del Mar** (Lima, Perú). Responde tres preguntas:

- **Si vas a comprar:** ¿cuántos pisos permite la norma en ese lote, y el proyecto que te ofrecen está dentro, depende de un bono o de la regla de vivienda de interés social (VIS), o pasa toda regla conocida?
- **Si vives cerca:** ¿qué altura pueden alcanzar los edificios a tu alrededor, qué cambios de zonificación hubo y qué carga suman en autos, agua y suelo?
- **En los bordes:** en las avenidas límite, ¿cuánto cambia la norma de una vereda a la otra y dónde chocan tres distritos?

Cada cifra muestra la ordenanza de la que sale.

> **Es una herramienta informativa, no un certificado.** La altura que vale para un lote es la del Certificado de Parámetros Urbanísticos y Edificatorios que emite la municipalidad. El mapa no dice si un proyecto es legal o ilegal: muestra qué permiten las normas publicadas y qué documentos pedir.

## Cómo funciona

- `data/rules.json` traduce las ordenanzas a reglas legibles por máquina: cuadros de altura, la fórmula 1.5(a+r), bonos, colindancia, VIS, retiros. Cada regla lleva su fuente (artículo y ordenanza).
- `scripts/` descarga las capas públicas del IMP y de OpenStreetMap, une cada zona con su norma y genera `web/data.json`.
- `web/index.html` es una página estática (MapLibre, sin servidor ni base de datos) que evalúa las reglas en el navegador.

| Norma | Dónde aplica |
|---|---|
| Ord. 1076-MML (ATN II) | Jesús María y Magdalena |
| Ord. 950-MML + RIN 523-MSI + plano de alturas IMP 2024 (ATN III) | San Isidro |
| Ord. 586-MDJM | Jesús María (colindancia, retiros, mínimos) |
| Ord. 031-MDMM | Magdalena (colindancia con edificios existentes, retiros) |
| Ord. 2361-2021-MML | Vivienda de interés social (VIS), fuera del ATN III |

Lo que falta y los límites conocidos están en [`notes/data_check.md`](notes/data_check.md).

## Verlo en tu computadora

```bash
python3 -m http.server 8000 -d web
```

Abre http://localhost:8000. El repositorio ya trae los datos generados, así que no hace falta instalar nada más.

## Reconstruir los datos

Necesitas Python 3.11 o más reciente.

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
python scripts/download.py          # capas del IMP → data/study/
python scripts/osm_buildings.py all # edificios y calles de OpenStreetMap → data/raw/osm/
python scripts/fetch_heights.py     # 3D-GloBFP (solo para priorizar el mapeo) → data/raw/heights/
python scripts/boundary_analysis.py # comparación de veredas en avenidas límite
python scripts/tripoints.py         # esquinas de tres distritos y límite San Isidro–Magdalena
python scripts/fetch_sentinel2.py   # fotos Sentinel-2 de 2022 y 2026 → data/raw/s2/
python scripts/satellite_changes.py # posibles edificios nuevos → data/mapping/cambios_satelite.csv
python scripts/fetch_mapillary.py   # ubicaciones de fotos de calle (necesita MAPILLARY_TOKEN) → data/raw/mapillary/
python scripts/mapillary_coverage.py # mejor foto por edificio → data/mapping/mapillary_cobertura.json
python scripts/mapping_tasks.py     # edificios sin pisos y calles prioritarias
python scripts/build_app_data.py    # → web/data.json y web/rules.json
python scripts/build_addresses.py   # números de casa de OpenStreetMap para la búsqueda → web/addresses.json
```

El plano de alturas de San Isidro (`data/si_alturas_2024.geojson`) ya viene digitalizado. Para rehacerlo, descarga el PDF del IMP indicado en [DATA.md](DATA.md) a `data/raw/planos/san_isidro_alturas_2024.pdf` y corre `scripts/digitize_si_heights.py`.

## Publicarlo

`.github/workflows/pages.yml` publica `web/` en GitHub Pages en cada cambio a `main`. Actívalo una vez en *Settings → Pages → Source: GitHub Actions*.

## Cómo ayudar

- **Contar pisos.** Solo el 8% de los edificios tiene su número de pisos en OpenStreetMap. Mira la pestaña *Colaborar* del mapa y la guía [`data/mapping/GUIA.md`](data/mapping/GUIA.md).
- **Revisar reglas.** Si una regla de `data/rules.json` está mal o desactualizada, abre un *issue* con la ordenanza y el artículo.
- **Sumar distritos.** Miraflores, Lince y San Borja son los siguientes naturales. Hay que codificar su ordenanza en `rules.json` y añadirlos a `STUDY` en los scripts.
- **Pedir licencias.** [`solicitudes/`](solicitudes/) tiene modelos de solicitud por Ley de Transparencia para pedir las licencias de edificación de cada municipalidad. Si recibes respuesta, compártela (sin datos personales) para construir la capa de proyectos con licencia.

Al abrir *issues* o enviar cambios:

- No acuses a un proyecto o empresa concreta de infringir la norma. Describe lo que dicen los documentos públicos.
- No subas datos personales: nombres, DNI o direcciones de personas.
- No copies datos de portales inmobiliarios ni de fuentes cuyos términos lo prohíben.

## Licencias

- **Código:** MIT, ver [LICENSE](LICENSE).
- **Datos:** cada fuente tiene la suya; ver [DATA.md](DATA.md). Lo derivado de OpenStreetMap (calles, edificios, tareas de mapeo) se distribuye bajo **ODbL**: © colaboradores de OpenStreetMap.

---

## In English

An open map of zoning rules in three districts of Lima, Peru: San Isidro, Jesús María and Magdalena del Mar. It helps first-time apartment buyers and neighbours check how many floors the published ordinances allow at a given lot. Buyers can compare that with a developer's advertised height, including density bonuses and the social-housing (VIS) height rule. Neighbours can see what may be built around them.

All rules live in `data/rules.json`, each with its legal source. The front end is a single static page in `web/`. It is informational only and not a legal certificate. See the Spanish sections above for build steps and how to contribute; issues in English are welcome.
