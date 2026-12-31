# Tráfico: qué se calcula y qué no

El tráfico sale igual en el mapa principal y en el modelo 3D: mismo código (`app/src/city/flow.ts`) y mismos datos.

## Calles: solo los autos de sus viviendas

1. **Viviendas de hoy.** Salen de los pisos y la huella de cada edificio, y se ajustan para sumar la población del censo 2025 a 3 personas por vivienda (unas 87 mil). Sin ese ajuste saldrían el doble.
2. **Viajes.** Entre 0.18 y 0.38 viajes en auto por vivienda en la hora punta: JICA 2012 para Lima centro, e ITE 221 (Estados Unidos) como techo. Todo se muestra como rango y con dos cifras como máximo.
3. **Camino.** Se respeta el sentido de cada calle (OpenStreetMap, vía Overture). Un cuarto de los viajes va hacia cada punto cardinal, y cada conductor juzga un poco distinto el largo de las calles (método de Burrell). Termina en la primera avenida. En la tarde se recorre al revés.
4. **Con lo permitido.** Lo bajo del rango llena las viviendas nuevas como las de hoy; lo alto las llena todas.

No cuenta tiendas, oficinas, colegios, reparto ni a quien corta camino. Una calle real puede tener más autos.

## Avenidas: lo que se ha medido, y nada más

- Velocidad promedio y mínima de Javier Prado y La Marina (Asociación Automotriz del Perú). Las demás van en gris: no encontramos datos abiertos.
- No damos un número de autos. Para Javier Prado se han publicado cifras que no coinciden: unos 5 000 vehículos en la hora punta (Invermet, citado por Perú21) y cerca de 16 000 por hora (MTC, citado por Vigilante, 2025).

## El movimiento

- **Calles:** cada auto de color es uno de los que espera el cálculo, a mitad del rango y a 20 km/h.
- **Avenidas:** es una ilustración. Los autos se siguen entre sí (Intelligent Driver Model), paran en semáforos supuestos, y las combis se detienen a recoger gente. La cantidad está puesta para que la velocidad se parezca a la medida; `app/tests/traffic.test.ts` lo comprueba. La mezcla de vehículos es de JICA 2004.
- De lejos la película va hasta 6 veces más rápido. Se puede pausar, y no se mueve si el sistema pide menos movimiento.

## Supuestos nuestros, sin fuente

Destinos repartidos por igual, desvío que se tolera (60 m), diferencia entre conductores (40 %), semáforos, carriles y densidad de las avenidas.

## Qué lo mejoraría

Un conteo de una hora en una calle local, o los aforos de los estudios viales que tienen las municipalidades. Desde junio de 2026 ya no se puede exigir ese estudio a los multifamiliares (Indecopi, Res. 0252-2026/SEL).
