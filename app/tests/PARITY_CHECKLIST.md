# Side-by-side check: old `web/` (:8000) vs new `app/` (:5173)

> **Historical record.** `web/` was retired in 6bed9a1, so this check can no longer be rerun. The goldens in `fixtures/golden.json.gz` carry the same guarantee in `npm test`.

Checked 2026-12-11 in the in-app browser (Chromium). "Same text" = the active tab's visible text
(`.view.on` innerText, whitespace collapsed) has the same length and SHA-1 in both.

| Check | Result |
|---|---|
| Example point on load (`/`) — Comprar, Mi barrio, Colaborar, Límites | same text, all 4 tabs |
| `?p=-77.0352,-12.0975#comprar` | same text |
| `?p=-77.0472,-12.0802&lot=300#comprar` | same text |
| `?p=-77.0655,-12.0925&f=12#vecinos` | same text |
| `?p=-77.04,-12.1&f=25&vis=1&park=1#comprar` | same text |
| `?p=-77.0735,-12.092667#comprar` (two-zone building from the goldens) | same text |
| Malformed link `?p=abc#foo` | both fall back to the example on Comprar; same text |
| Search "av salaverry 2431" + Enter | same text; box reads "Avenida General Felipe Salaverry 2431 — San Isidro" |
| Tap on the map (Mi barrio) | same text |
| Límites: first tripoint, then first avenue in the list | same `#binfo` text for both |
| Map at the example view (zones, heights, lines, pin) | visually identical at 2× zoom |
| Phone 375×812: legend starts folded, tap shows bottom sheet, "Ver detalle" closes it and scrolls to the card | same behaviour |
| Colaborar at zoom 16: the no-floors outlines (magenta / amber / grey) are drawn | yes, after the fix in the final review (7,347 outlines loaded, 268 drawn at the example point) |
| `data.json` missing | both show "No se pudieron cargar los datos." |
| Console | no errors in either (only MapLibre's "Geolocation not available" warning, in both) |

Not compared: scroll timing on phones (the browser pane was hidden and throttled frames, so timings were not
meaningful; the handler is the same code as before). Real geolocation (not available in the pane).

Goldens widened after the final review: one point inside every zoning and heights-plan area was added (5,280 points, 28,512 cases); all match.

Owner sign-off: ☐
