# ¿Cuántos pisos se pueden construir aquí?

Un mapa abierto de la zonificación de **San Isidro, Jesús María y Magdalena del Mar** (Lima, Perú). Responde tres preguntas:

- **Si vas a comprar:** ¿cuántos pisos permite la norma en ese lote, y el proyecto que te ofrecen está dentro, depende de un bono o de la regla de vivienda de interés social (VIS), o pasa toda regla conocida?
- **Si vives cerca:** ¿qué altura pueden alcanzar los edificios a tu alrededor, qué cambios de zonificación hubo y qué carga suman en autos, agua y suelo?
- **En los bordes:** en las avenidas límite, ¿cuánto cambia la norma de una vereda a la otra y dónde chocan tres distritos?

Cada cifra muestra la ordenanza de la que sale.

> **Es una herramienta informativa, no un certificado.** La altura que vale para un lote es la del Certificado de Parámetros Urbanísticos y Edificatorios que emite la municipalidad. El mapa no dice si un proyecto es legal o ilegal: muestra qué permiten las normas publicadas y qué documentos pedir.

## Cómo funciona

- `data/rules.json` traduce las ordenanzas a reglas legibles por máquina: cuadros de altura, la fórmula 1.5(a+r), bonos, colindancia, VIS, retiros. Cada regla lleva su fuente (artículo y ordenanza).
- `scripts/` descarga las capas públicas del IMP y de OpenStreetMap, une cada zona con su norma y genera `app/public/data/data.json`.
- `app/` es la página: React y TypeScript con MapLibre, compilada a archivos estáticos (sin servidor ni base de datos). Evalúa las reglas en el navegador. El motor está en `app/src/domain/`, cada capa del mapa en `app/src/map/layers/` y el modelo 3D en `app/src/city/` y `app/src/preview/`.

| Norma | Dónde aplica |
|---|---|
| Ord. 1076-MML (ATN II) | Jesús María y Magdalena |
| Ord. 950-MML + RIN 523-MSI + plano de alturas IMP 2024 (ATN III) | San Isidro |
| Ord. 586-MDJM | Jesús María (colindancia, retiros, mínimos) |
| Ord. 031-MDMM | Magdalena (colindancia con edificios existentes, retiros) |
| Ord. 2361-2021-MML | Vivienda de interés social (VIS), fuera del ATN III |

Lo que falta y los límites conocidos están en [`notes/data_check.md`](notes/data_check.md).

## Alto: el modelo 3D del barrio

![Alto en la Residencial San Felipe](docs/img/alto.jpg)

`app/modelo.html` muestra en 3D el barrio de hoy y lo que la zonificación deja construir. Sirve para tres preguntas:

- **Quieren cambiar mi calle.** Prueba otra regla en una o varias manzanas y compárala con la de hoy: viviendas, autos y vecinos que perderían sol. Se comparte con un enlace o con una hoja de una página.
- **¿Compro aquí?** Desde el mapa principal, «Qué puede crecer» muestra qué vecinos le quitarían más sol a ese edificio.
- **¿Qué cambió en mi distrito?** `app/cambios.html` lista los cambios de zonificación publicados, con un canal de noticias (`data/cambios.xml`).

También permite dibujar un edificio y contar pisos con fotos de la calle. En desarrollo: http://localhost:5173/modelo.html. Los recorridos completos están en [`docs/recorridos.md`](docs/recorridos.md).

Funciona con archivos estáticos: la ciudad está cortada en mosaicos de 200 m y la página pide solo los cercanos. Cómo está armado, cómo agregar un distrito o una capa, y sus límites: [`docs/modelo-3d.md`](docs/modelo-3d.md).

## Verlo en tu computadora

Necesitas Node 22 o más reciente.

```bash
cd app && npm install && npm run dev
```

Abre http://localhost:5173. El repositorio ya trae los datos generados.

Pruebas y versión para publicar:

```bash
cd app && npm test && npm run build
```

Las pruebas comparan el motor y los paneles con los resultados de la página anterior, guardados en `app/tests/fixtures/golden.json.gz`.

## Reconstruir los datos

Necesitas Python 3.11 o más reciente.

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

```bash
python scripts/download.py          # capas del IMP → data/study/
python scripts/osm_buildings.py all # edificios y calles de OpenStreetMap → data/raw/osm/
python scripts/fetch_heights.py     # 3D-GloBFP 2020: prioridad del mapeo y altura donde Google no tiene dato → data/raw/heights/
python scripts/fetch_overture.py    # huellas, calles y verde para el modelo 3D → data/raw/overture/
python scripts/boundary_analysis.py # comparación de veredas en avenidas límite
python scripts/tripoints.py         # esquinas de tres distritos y límite San Isidro–Magdalena
python scripts/fetch_sentinel2.py   # fotos Sentinel-2 de 2022 y 2026 → data/raw/s2/
python scripts/satellite_changes.py # posibles edificios nuevos → data/mapping/cambios_satelite.csv
python scripts/fetch_mapillary.py   # ubicaciones de fotos de calle (necesita MAPILLARY_TOKEN) → data/raw/mapillary/
python scripts/mapillary_coverage.py # mejor foto por edificio → data/mapping/mapillary_cobertura.json
python scripts/mapping_tasks.py     # edificios sin pisos y calles prioritarias
python scripts/build_app_data.py    # → app/public/data/data.json y rules.json
python scripts/build_addresses.py   # números de casa de OpenStreetMap para la búsqueda → app/public/data/addresses.json
python scripts/build_city_tiles.py  # mosaicos del modelo 3D → app/public/data/city/t/
python scripts/build_roads.py      # calles por donde pasan autos, con su sentido → app/public/data/roads.json y los mosaicos
python scripts/enrich_city_tiles.py # alturas 2023 de Google, ids de OpenStreetMap y fotos, en los mismos mosaicos
python scripts/fetch_services.py    # colegios y mar → app/public/data/city/services.json
cd app && npm run law               # qué cabe en cada lote y qué límites son estimados → los mismos mosaicos
npm run city                        # sol, pisos y calles de cada mosaico → app/public/data/city/f/ y roads.json
npm run cambios                     # lista y canal de cambios de zonificación → app/public/data/cambios.json y .xml
```

El plano de alturas de San Isidro (`data/si_alturas_2024.geojson`) ya viene digitalizado. Para rehacerlo, descarga el PDF del IMP indicado en [DATA.md](DATA.md) a `data/raw/planos/san_isidro_alturas_2024.pdf` y corre `scripts/digitize_si_heights.py`.

## Publicarlo

`.github/workflows/pages.yml` corre las pruebas, compila `app/` y publica `app/dist` en GitHub Pages en cada cambio a `main`. Actívalo una vez en *Settings → Pages → Source: GitHub Actions*.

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

All rules live in `data/rules.json`, each with its legal source. The front end is a static React + TypeScript app in `app/`. It includes *Alto*, a 3D model of the neighbourhood today and at full zoning height, at `modelo.html` (see [`docs/modelo-3d.md`](docs/modelo-3d.md), in Spanish). It is informational only and not a legal certificate. See the Spanish sections above for build steps and how to contribute; issues in English are welcome.
