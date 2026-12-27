# Recorridos: quién llega a Alto, qué hace y dónde termina

Cada recorrido tiene una pregunta, una entrada, pocos pasos y un final claro. Si un recorrido no termina en algo que la persona pueda usar, está incompleto.

| Quién | Su pregunta | Entra por | Pasos | Termina con |
|---|---|---|---|---|
| **Recién llegado** | ¿Qué es esto? | `modelo.html` sin nada más | Guía de cinco pasos sobre la página real, se puede cerrar en cualquiera | Su calle en el buscador, o el barrio de hoy |
| **Vecino** | Quieren cambiar mi calle, ¿qué cambia? | Buscador, un edificio, un enlace de un vecino o la lista de cambios | Toca su manzana → «Probar otra regla» → mueve los pisos → suma otras manzanas | Comparación entre la regla de hoy y la propuesta, y una hoja para imprimir o un enlace |
| **Comprador** | ¿Qué puede pasar al lado? | «Verlo en 3D» desde el mapa principal, o el buscador | Ve su edificio con lo permitido → qué vecinos le quitarían más sol → toca uno para verlo | La lista de papeles que debe pedir, en el mapa principal con el mismo punto |
| **Quien quiere ayudar** | ¿Cómo mejoro el mapa? | Un edificio con altura estimada, o «Contar uno» en Alturas | Mira la foto → pone los pisos → guarda | Su conteo en el modelo, el enlace para pasarlo a OpenStreetMap y el siguiente edificio |
| **Quien sigue los cambios** | ¿Qué se aprobó en mi distrito? | `cambios.html` o el canal de noticias (Atom) | Filtra por distrito → abre un cambio | El lugar en 3D con lo que dice la ordenanza y lo que no sabemos |
| **Estudiante, periodista o municipio** | ¿Cómo explico un escenario? | Dibujar un edificio | Traza la forma → pisos → lee el Balance o una capa | Enlace que abre lo mismo, o la hoja de una página |

## Desvíos que también deben funcionar

- **El enlace llega antes que la ciudad.** Se abre el mapa en ese punto y el escenario aparece cuando cargan sus mosaicos.
- **El enlace está mal escrito o es de otro lugar.** Se ignora la parte que no se entiende y se muestra el resto, sin error.
- **Quien abre un enlace no ve la guía.** Vino a ver algo; la guía queda en «Cómo se calcula».
- **No hay edificio, no hay zona o no hay altura.** El panel lo dice y ofrece lo que sí se puede hacer ahí.
- **La foto no carga o es antigua.** Siempre hay un enlace directo a Mapillary y se puede salir sin contar.
- **El navegador no guarda datos** (ventana privada). El conteo dura hasta cerrar la página y se avisa que solo se ve ahí.
- **Escape o la X** deshacen un nivel a la vez: primero la hoja, luego el escenario o el edificio, y se vuelve al barrio.
- **Sin mouse.** Todo se alcanza con teclado; en el teléfono todo se hace con un dedo.

## Lo que ningún recorrido dice

- Que un proyecto es legal o ilegal.
- Una altura estimada como si estuviera contada.
- «Perdería», «cabrían» o «crecería» cuando se está mirando el presente.
- Los pisos de una ordenanza que no hemos leído, sin decir de dónde salen.
