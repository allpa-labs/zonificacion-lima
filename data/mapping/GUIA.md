# Contar pisos en Lima Moderna: guía para quien organiza

## Por qué

El mapa "¿Cuántos pisos aquí?" necesita la altura real de los edificios para dos cosas:

- La regla de colindancia de San Isidro y Magdalena, que deja subir a un edificio nuevo hasta el promedio con su vecino más alto.
- La tarjeta "Edificios altos mapeados cerca".

Hoy solo 679 de 8,442 edificios (8%) tienen el número de pisos en OpenStreetMap (OSM). Probamos los dos conjuntos de datos satelitales abiertos: subestiman las torres y no ven nada construido después de 2020 (detalle en `notes/data_check.md`). Contar a pie es la única fuente abierta y fiable.

## Archivos

| Archivo | Para qué |
|---|---|
| `maproulette_pisos.geojson` | Una tarea por edificio sin pisos de prioridad alta o media (3,675 tareas), en GeoJSON línea por línea, listo para crear un reto en MapRoulette. Cada tarea abre el edificio ya elegido (`way/ID`). |
| `calles_prioritarias.csv` | Las 15 calles con más edificios de prioridad alta, para planificar caminatas. |
| `summary.json` | Avance por distrito, el mismo que muestra la pestaña Colaborar. |

La prioridad depende del tamaño del edificio, de la altura que permite la zona y de una estimación satelital de 2020 (3D-GloBFP). Esa estimación **no** está en ningún archivo: sirve solo para ordenar, y nadie debe copiarla a OSM.

## Antes de empezar: reglas de OSM para ediciones organizadas

OSM pide documentar cualquier actividad organizada ([Organised Editing Guidelines](https://osmfoundation.org/wiki/Organised_Editing_Guidelines)). Antes de convocar:

1. Crea una página en la wiki de OSM, por ejemplo `Lima/Cuántos pisos`. Debe decir:
   - quién organiza y cómo contactarte;
   - qué se edita: solo `building:levels` (y `roof:levels` si se ve) en edificios que ya existen;
   - las herramientas: StreetComplete, iD y MapRoulette;
   - el hashtag `#CuantosPisosLima`.
2. Avisa a la comunidad local de OSM Perú en su foro o canal y pide comentarios.
3. Si cada participante edita con su propia cuenta, no hace falta nada más.

## Cómo contar (para participantes)

- Cuenta los pisos sobre el suelo, incluida la planta baja. Ese número va en **Niveles** (`building:levels`). No cuentes sótanos.
- Una caseta o un cuarto de máquinas en la azotea no cuenta como piso. Si hay un piso retirado habitable, puede ir en `roof:levels`.
- Registra solo lo que ves en el lugar. **No copies** de Google Maps o Street View, de anuncios de inmobiliarias ni de las estimaciones satelitales: sus licencias no lo permiten y OSM borra esos datos. Las fotos de Mapillary o Panoramax sí se pueden usar.
- Si el edificio está en obra, no pongas pisos hasta que la estructura esté terminada.
- Si un edificio del mapa ya no existe o es otro, no lo corrijas a ciegas: deja una nota en OSM.

## Tres formas de participar

1. **Caminata con StreetComplete** (Android o iPhone). En la configuración de "misiones", deja activa "¿Cuántos pisos tiene este edificio?". Recorre las calles de `calles_prioritarias.csv`.
2. **Desde casa, con lo que ya contaste.** En el mapa, pestaña Colaborar, toca un edificio y luego "Agregar pisos en OpenStreetMap". El editor iD se abre con el edificio elegido y el hashtag ya puesto.
3. **Reto de MapRoulette** (para quien organiza):
   - Entra con tu cuenta de OSM a maproulette.org.
   - Crea un proyecto y un reto, y sube `maproulette_pisos.geojson` como archivo de tareas.
   - Instrucciones del reto: "Agrega building:levels solo si conoces el edificio o tienes fotos de Mapillary o Panoramax. Si no, marca 'Demasiado difícil / No puedo verlo'."
   - Usa `prioridad` (1 = alta) para ordenar las tareas.

## Después

- Actualiza los datos con `python scripts/osm_buildings.py`, luego `python scripts/mapping_tasks.py` y por último `python scripts/build_app_data.py`. La pestaña Colaborar mostrará el avance.
- Para ver qué se editó, busca el hashtag `#CuantosPisosLima` en [OSMCha](https://osmcha.org/).
