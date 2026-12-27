# Alto: el modelo 3D del barrio

Alto muestra en 3D qué hay hoy en un barrio de Lima, qué deja construir la zonificación y qué le haría eso al sol, a las alturas y a las calles. Está en `app/modelo.html`. Se publica con el resto del sitio, pero el mapa principal todavía no lo enlaza.

En desarrollo: `cd app && npm run dev` y abre http://localhost:5173/modelo.html.

![Alto en la Residencial San Felipe](img/alto.jpg)

## Qué se puede hacer

- **Ver el barrio de hoy a lo permitido.** La barra de abajo hace crecer los edificios hasta la altura de la norma.
- **Leerlo por capas.** Zonas, Alturas, Luz y Calles responden una pregunta cada una.
- **Señalar en los dos sentidos.** Una fila del panel enciende sus edificios o su calle, y el modelo enciende su fila. Un clic la deja encendida; otro clic o Escape la apaga.
- **Probar un edificio.** Se dibuja con una línea o se parte de uno que existe. El Balance resume su efecto en cinco lecturas de 0 a 100, y la «i» de cada una explica su puntaje.
- **Cambiar la vista.** 3D o plano, y tres estilos: Sol, Luna y Línea.

## Reglas del texto

1. **Hoy se dice en presente.** Mientras la barra está en «Hoy» y no hay un edificio de prueba, nada dice «perdería», «cabrían» o «se llenarían». `app/tests/alto.test.tsx` lo comprueba en cada capa.
2. **Un estimado se nombra como estimado.** Solo se cuentan alturas contadas o estimadas por satélite. Los demás edificios se dibujan de dos pisos y el panel dice cuántos son.
3. **No se juzga un proyecto.** El Balance es una guía propia, no una evaluación oficial.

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
| `app/src/city/health.ts` | Las cinco lecturas del Balance |
| `app/src/city/names.ts` | Qué nombres de calle escribir en cada acercamiento, y dónde |
| `app/src/city/draw.ts`, `figures.ts`, `looks.ts` | Geometría del dibujo a mano, gráficos en SVG y estilos |
| `app/src/city/scene/` | Escena en three.js: mallas, sombreadores y letras |
| `app/src/preview/Neighbourhood.tsx` | Une la escena con el panel y los controles |
| `app/src/preview/LensPanel.tsx`, `BuildingPanels.tsx` | Texto de las capas y de un edificio |
| `app/src/preview/usePointing.ts`, `describe.ts` | Qué se señala, con una pausa corta para no reaccionar al pasar de largo |
| `app/src/preview/ui/` | Componentes sin lógica de la ciudad |

`app/src/city/` no depende de React. Todo menos `scene/` funciona también en Node, y por eso `npm run city` mide la ciudad con el mismo código que usa la página.

## Los datos

La ciudad se divide en mosaicos de 200 m. La página pide solo los que rodean la vista, así que cubrir más distritos no hace más pesada la primera carga.

| Archivo en `app/public/data/city/` | Contenido | Lo genera |
|---|---|---|
| `index.json` | Origen, escala y lista de mosaicos | `scripts/build_city_tiles.py` |
| `t/<x>_<y>.json` | Edificios, calles, zonas, verde y árboles | `scripts/build_city_tiles.py` |
| `f/<x>_<y>.json` | Sol y pisos, y viviendas que salen por cada calle: hoy (`n`) y las que se sumarían (`r`) | `npm run city` |
| `streets.json` | Calles y números de casa para la búsqueda | `npm run city` |

Los números de `f/` siguen el orden de `t/`. Si cambias `t/`, vuelve a correr `npm run city`.

## Cómo ampliarlo

- **Otro distrito.** Agrega su zonificación a `data.json`, amplía `BOX` en `scripts/fetch_overture.py` y vuelve a generar los mosaicos. El código no cambia.
- **Otra capa.** Agrega su nombre a `Lens` (`scene/scene.ts`), su vista en `LensPanel.tsx` con un texto para hoy y otro para lo permitido, su pestaña en `Neighbourhood.tsx` y su frase en `describe.ts`. Agrégala también a la prueba de `alto.test.tsx`.
- **Otro estilo.** Es un objeto más en `looks.ts`. Un estilo cambia colores y trazos, nunca geometría ni números.
- **Un servidor en lugar de archivos.** Escribe otra clase que cumpla `CitySource`. La escena y el panel no cambian.

## Límites conocidos

- La altura permitida se aplica a la huella actual de cada edificio, para un lote común y sin bonos. No tenemos lotes.
- Las viviendas se estiman con 70 m² por vivienda y 80 % de área vendible. Donde nadie contó los pisos se suponen dos.
- **Calles** compara calles entre sí. No es un conteo de autos y se detiene en la avenida.
- El sol se simula con cielo despejado el 21 de marzo.
- Los viajes en auto del Balance usan una referencia de Estados Unidos: no encontramos una para Lima.
- Se revisó en navegadores de escritorio con tamaños de computadora y de teléfono, no en teléfonos reales.
