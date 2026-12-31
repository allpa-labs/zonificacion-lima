# Evals: ¿Alto dice lo mismo que la municipalidad?

`npm run eval` compara las respuestas de Alto con documentos oficiales y escribe [RESULTADOS.md](RESULTADOS.md), con aciertos y fallas. Usa el mismo motor y los mismos datos que la página.

## Las pruebas

`casos.json` guarda lo que dice cada documento. **Nunca copies ahí una respuesta de Alto ni un dato de `rules.json`:** lo esperado sale del documento, leído antes de mirar a Alto. Hay cuatro clases de evidencia y no se suman entre sí:

| Tipo | Qué es | Qué prueba |
|---|---|---|
| `certificado` | Certificado de parámetros leído directamente | La respuesta para ese lote en esa fecha |
| `proyecto` | Memoria de una inmobiliaria, casi siempre con el certificado citado | Una segunda opinión: la altura suele ser cálculo del proyectista |
| `plano` | Plano de alturas del IMP leído a ojo | Que Alto copió bien el plano |
| `norma` | Tabla de la Ord. 1076-MML | Que la regla está bien escrita |

## Los resultados

- **coincide / difiere:** los pisos deben ser iguales; un rango no basta. Las alturas en metros se pasan a pisos de 3 m, hacia abajo. El ancho de vía admite 0.5 m.
- **sin dato:** Alto no da una cifra y el documento sí.
- **ubicación dudosa:** no sabemos el punto exacto y los puntos posibles dan resultados distintos.
- **no comparable:** la norma cambió después del documento.

## Agregar un certificado

Añade un caso a `casos.json` con `tipo: "certificado"`, número y fecha en `documento`, el punto en `at` (`[longitud, latitud]`), el área en `lote` y lo que dice en `espera`: `zona`, `pisos`, `metros`, `ancho`, `libre`. No copies nombres de personas. Si la ubicación es aproximada, pon varios puntos. Luego:

    npm run eval                 # compara y escribe RESULTADOS.md
    npm run eval -- --aceptar    # además acepta el resultado de hoy como línea base

`npm test` compara con `linea-base.json`: una falla conocida no bloquea la publicación, pero cualquier cambio sí, también una mejora, para que se acepte a propósito. La lista de certificados por pedir está en [`solicitudes/certificados.md`](../../solicitudes/certificados.md).

## Lo que falta y lo que se descartó

- **Anchos de vía en Jesús María.** Alto usa el plan metropolitano (Ord. 341-MML). La municipalidad tiene su propio plano de vías locales (VL-01), citado en una memoria, que no encontramos en línea. No copiamos los anchos de las memorias: son de unos pocos lotes y no son la fuente oficial. Mientras tanto, Alto avisa donde el ancho cambia la altura.
- No encontramos ningún certificado legible de Magdalena. Allí solo está probado el plano, y la zona de un lote.
- Se dejaron fuera lotes a menos de unos 10 m del borde entre dos colores del plano, donde la lectura a ojo no es segura.
- Se descartaron tres documentos de internet que parecen trabajos de estudiantes o copias alteradas: Scribd 468020965 (certificado “N.º 00”), 485382882 (rehecho, con código de estudiante) y 868640159 (repite el código catastral de otro lote).
- San Isidro publica su plano local de alturas en [gob.pe](https://www.gob.pe/institucion/munisanisidro-lima/informes-publicaciones/4383122-plano-de-altura-de-edificaciones-en-san-isidro). Alto aún no lo usa y estima esas alturas.
