# Alto: el modelo 3D del barrio

Alto muestra en 3D qué hay hoy en un barrio de Lima, qué deja construir la zonificación y qué le haría eso al sol, a las alturas y a las calles. Está en `app/modelo.html`. El mapa principal lo enlaza desde cada lugar elegido.

En desarrollo: `cd app && npm run dev` y abre http://localhost:5173/modelo.html.

![Alto en la Residencial San Felipe](img/alto.jpg)

## Qué se puede hacer

- **Ver el barrio de hoy a lo permitido.** La barra de abajo hace crecer los edificios hasta la altura de la norma.
- **Leerlo por capas.** Zonas, Alturas, Luz y Calles responden una pregunta cada una.
- **Señalar en los dos sentidos.** Una fila del panel enciende sus edificios o su calle, y el modelo enciende su fila. Un clic la deja encendida; otro clic o Escape la apaga.
- **Probar un edificio.** Se dibuja con una línea o se parte de uno que existe. El Balance resume su efecto en cinco lecturas de 0 a 100, y la «i» de cada una explica su puntaje.
- **Probar otra regla.** Desde un edificio, se eligen los pisos para su manzana y se suman otras. El panel compara la regla de hoy con la nueva.
- **Ver qué puede pasar al lado.** Con lo permitido, el panel de un edificio nombra a los vecinos que le quitarían más sol, cada uno por separado.
- **Contar pisos.** Con una foto de Mapillary. El conteo se guarda solo en ese navegador; para compartirlo hay un enlace al editor de OpenStreetMap.
- **Seguir los cambios de zonificación.** `cambios.html` los lista, y cada uno se abre en 3D con lo que dice la ordenanza y lo que no sabemos.
- **Compartir.** El enlace guarda la vista y el escenario. La hoja de una página se imprime o se guarda en PDF.
- **Cambiar la vista.** 3D o plano, y tres estilos: Sol, Luna y Línea.

![Otra regla en dos manzanas](img/regla.jpg)

Quién hace qué, paso a paso: [`recorridos.md`](recorridos.md).

## Reglas del texto

1. **Hoy se dice en presente.** Mientras la barra está en «Hoy» y no hay un edificio de prueba, nada dice «perdería», «cabrían» o «se llenarían». `app/tests/alto.test.tsx` lo comprueba en cada capa.
2. **Un estimado se nombra como estimado.** Solo se cuentan alturas contadas o estimadas por satélite. Los demás edificios se dibujan de dos pisos y el panel dice cuántos son.
3. **No se juzga un proyecto.** El Balance es una guía propia, no una evaluación oficial.
4. **Lo que no se leyó se dice.** `data/cambios_notas.json` separa lo que dice la ordenanza de lo que cuenta la prensa, y nombra lo que falta.

## Cómo está armado

Los datos van en una sola dirección: archivos → `city/` → escena y panel.

| Dónde | Qué hace |
|---|---|
| `app/src/city/types.ts` | Formato de los mosaicos, con tipos y unidades |
| `app/src/city/source.ts` | De dónde vienen los mosaicos (`CitySource`; hoy, archivos estáticos) |
| `app/src/city/grid.ts` | Cuadrícula en metros y lectura de mosaicos |
| `app/src/city/light.ts`, `facts.ts` | Horas de sol, y qué cambia con un edificio nuevo |
| `app/src/city/flow.ts` | Camino más corto de cada vivienda a una avenida, hoy y con lo permitido |
| `app/src/city/around.ts` | Los números del panel a 400 m del centro de la vista |
| `app/src/city/block.ts`, `rule.ts` | La manzana que comparte una regla, y la comparación entre la regla de hoy y otra |
| `app/src/city/counts.ts` | Pisos contados por quien mira, puestos sobre los mosaicos |
| `app/src/city/lima.ts` | Lo propio de Lima: distritos, lugares de inicio y límites |
| `app/src/city/health.ts` | Las cinco lecturas del Balance |
| `app/src/city/names.ts` | Qué nombres de calle escribir en cada acercamiento, y dónde |
| `app/src/city/draw.ts`, `figures.ts`, `looks.ts` | Geometría del dibujo a mano, gráficos en SVG y estilos |
| `app/src/city/scene/` | Escena en three.js: mallas, sombreadores y letras |
| `app/src/preview/Neighbourhood.tsx` | Une la escena con el panel y los controles |
| `app/src/preview/LensPanel.tsx`, `BuildingPanels.tsx` | Texto de las capas y de un edificio |
| `app/src/preview/ChangePanel.tsx`, `CountPanel.tsx`, `Sheet.tsx`, `summary.ts` | Un cambio publicado, el conteo de pisos y la hoja de una página |
| `app/src/preview/link.ts` | Qué guarda un enlace y cómo se lee |
| `app/src/preview/cambios.tsx`, `app/scripts/cambios.ts` | La página de cambios, y el programa que escribe la lista y el canal |
| `app/src/preview/usePointing.ts`, `describe.ts` | Qué se señala, con una pausa corta para no reaccionar al pasar de largo |
| `app/src/preview/ui/` | Componentes sin lógica de la ciudad |

`app/src/city/` no depende de React. Todo menos `scene/` funciona también en Node, y por eso `npm run city` mide la ciudad con el mismo código que usa la página.

## Los datos

La ciudad se divide en mosaicos de 200 m. La página pide solo los que rodean la vista, así que cubrir más distritos no hace más pesada la primera carga.

| Archivo en `app/public/data/city/` | Contenido | Lo genera |
|---|---|---|
| `index.json` | Origen, escala y lista de mosaicos | `scripts/build_city_tiles.py` |
| `t/<x>_<y>.json` | Edificios, calles, zonas, verde y árboles | `scripts/build_city_tiles.py` |
| los mismos `t/` | Altura estimada de 2023, id de OpenStreetMap (`o`), foto (`p`) y si conviene contarlo primero (`q`) | `scripts/enrich_city_tiles.py` |
| `f/<x>_<y>.json` | Sol y pisos, y viviendas que salen por cada calle: hoy (`n`) y las que se sumarían (`r`) | `npm run city` |
| `streets.json` | Calles y números de casa para la búsqueda | `npm run city` |

Los números de `f/` siguen el orden de `t/`. Si cambias `t/`, corre `enrich_city_tiles.py` y después `npm run city`.

`app/public/data/cambios.json` y `cambios.xml` salen de `data.json` y `data/cambios_notas.json` con `npm run cambios`. La dirección pública del sitio está en `SITE`, en `app/scripts/cambios.ts`: cámbiala si el sitio se muda.

## El enlace

Todo es opcional, y lo que está mal escrito se ignora.

| Parte | Qué dice |
|---|---|
| `v`, `n` | Vista (longitud, latitud, distancia, inclinación, giro) y nombre del lugar |
| `capa`, `g`, `h`, `estilo`, `plano` | Capa, cuánto ha crecido (0 a 100), hora, estilo y plano |
| `p`, `f` | Un lugar, y cuántos pisos probar ahí |
| `e` | Un edificio dibujado: pisos, primera esquina y las demás en decímetros |
| `r` | Otra regla: pisos y un punto dentro de cada manzana |
| `cambio`, `ejemplo` | Un cambio de zonificación, y si se muestra su ejemplo |

## Rendimiento

La escena dibuja solo cuando algo cambia: si nada se mueve, no gasta nada. Cada motivo para volver a dibujar pasa por `dirty` y `wake()` en `scene/scene.ts`; el ciclo sigue mientras haya algo en camino (una transición, la inercia después de arrastrar, nombres que aparecen) y se detiene solo. Dibuja como mucho 60 cuadros por segundo.

Al abrir, `scene/tier.ts` elige un nivel según el equipo:

| Nivel | Para quién | Píxeles por punto | Mapa de sombras | Contorno |
|---|---|---|---|---|
| `normal` | computadoras | hasta 1,5 | 2048 | sí |
| `low` | teléfonos, equipos con 4 GB o menos, 4 núcleos o menos, pantallas chicas | hasta 1,25 | 1024 | no |

`?tier=low` o `?tier=normal` en la dirección fuerza uno, para probar. Si el navegador no puede dibujar en 3D, la página lo dice y enlaza al mapa. Si el navegador quita el dibujo (pasa en teléfonos con poca memoria), la escena espera a que vuelva.

### Revisión automática

```bash
cd app && npm run build && npm run perf
```

`tests/perf/check.mjs` abre las dos páginas en Chromium sin ventana. Falla si, tras 2 s sin tocar nada, hay cuadros o dibujos; si el lienzo pasa de 3,2 MP en una computadora o de 1,2 MP en un teléfono; si el mapa de sombras pasa de 2048 (1024 en teléfono); si un cuadro pasa de 1000 llamadas de dibujo; si al elegir un punto la respuesta rápida difiere de la lenta; o si el código de `modelo.html` pasa de 210 kB comprimido (260 kB el de `index.html`). Los tiempos solo avisan cuando pasan en más de 30 % la mediana guardada en `tests/perf/baseline.json`: Chromium sin ventana dibuja con el procesador, así que sirven para comparar, no como tiempos reales. `PERF_UPDATE=1 npm run perf` guarda los nuevos. La misma revisión corre en GitHub con cada pull request (`.github/workflows/perf.yml`).

### Revisión a mano, antes de publicar

En una versión de publicación (`npm run build && npm run preview`), no en `npm run dev`.

- **Mac.** Monitor de Actividad, pestaña CPU y Energía. Con la página quieta 10 s, "Google Chrome Helper (GPU)" y "(Renderer)" deben bajar a casi 0 %. Al girar el modelo suben y vuelven a bajar unos 2 s después de soltar. Repite en Safari y con una pantalla externa 4K si la hay. La Mac no debe calentarse ni encender el ventilador con la página quieta.
- **iPhone** (Safari, de preferencia un modelo de hace 3 o 4 años). Abre `modelo.html`, gira, acerca con dos dedos, toca edificios, mueve la barra de "Así podría crecer" y la del sol. Cambia a otra app un minuto y vuelve: el modelo debe seguir ahí o avisar que se recupera. Prueba también con Modo de bajo consumo.
- **Android de gama media** (por ejemplo Moto G o Galaxy A, con 3 o 4 GB). Lo mismo que en iPhone, en Chrome. Navega 5 minutos por distintos barrios: no debe cerrarse la pestaña ni quedar en blanco. En `chrome://inspect` se puede ver la memoria.
- **En todos.** El mapa principal (`index.html`) debe responder al primer toque mientras termina de cargar; tocar un edificio sin pisos poco después de abrir debe mostrar su tarjeta igual.

## Cómo ampliarlo

- **Otro distrito.** Agrega su zonificación a `data.json`, su nombre a `COVERED` en `city/lima.ts`, amplía `BOX` en `scripts/fetch_overture.py` y vuelve a generar los mosaicos.
- **Otra ciudad.** Además, su propia versión de `city/lima.ts` y de `data/rules.json`. Las alturas de Google cubren gran parte de América Latina, África y Asia del Sur.
- **Otra capa.** Agrega su nombre a `Lens` (`scene/scene.ts`), su vista en `LensPanel.tsx` con un texto para hoy y otro para lo permitido, su pestaña en `Neighbourhood.tsx` y su frase en `describe.ts`. Agrégala también a la prueba de `alto.test.tsx`.
- **Otro estilo.** Es un objeto más en `looks.ts`. Un estilo cambia colores y trazos, nunca geometría ni números.
- **Un servidor en lugar de archivos.** Escribe otra clase que cumpla `CitySource`. La escena y el panel no cambian.

## Límites conocidos

- La altura permitida se aplica a la huella actual de cada edificio, para un lote común y sin bonos. No tenemos lotes.
- Las viviendas se estiman con 70 m² por vivienda y 80 % de área vendible. Donde nadie contó los pisos se suponen dos.
- **Calles** compara calles entre sí. No es un conteo de autos y se detiene en la avenida.
- Las alturas estimadas son de 2023 y ven bajos los edificios altos: de los edificios de 21 pisos o más, solo 1 de cada 10 queda a dos pisos de lo contado. Detalle en `notes/data_check.md`.
- Al probar otra regla se supone que todo se construye hasta ella, sobre las huellas de hoy.
- La lista de cambios se actualiza a mano, cuando se vuelven a bajar las capas del IMP.
- El sol se simula con cielo despejado el 21 de marzo.
- Los viajes en auto del Balance usan una referencia de Estados Unidos: no encontramos una para Lima.
- Se revisó en navegadores de escritorio con tamaños de computadora y de teléfono, no en teléfonos reales. Ver la revisión a mano en Rendimiento.
