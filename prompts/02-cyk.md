# Etapa 2 — Simulador CYK
Leé AGENTS.md y `docs/cyk.md` (algoritmo, parser, ejemplo dorado). No leas otros docs.

## Archivos a crear
- `js/cyk.js` — núcleo puro: devuelve { n, table, trace, accepted }.
- `js/cyk-grammar.js` — parser + validación FNC (errores con línea y motivo).
- `js/cyk-render.js`, `js/cyk-main.js`, `cyk.html`, `css/cyk.css`.
- `test/cyk.js`, `test/cyk-grammar.js` (mismo estilo que los tests existentes).
Además: habilitar la tarjeta CYK del menú.

## UI
- Textarea de gramática, input de ω, botones "Resolver" y "Cargar ejemplo" (precarga el ejemplo dorado de docs/cyk.md).
- Semi-matriz triangular como tabla HTML: filas = i, columnas = j; celdas con j > n-i+1 sin dibujar; "∅" para vacío, "{S, Y}" para los demás; encabezado con los símbolos de ω.
- Resaltar la celda t[1][n].
- Clic en una celda → debajo, la justificación (substring, divisiones k y pares (B, C), o la producción A → a).
- Veredicto final bien visible: "ω ∈ L(G)" (verde) / "ω ∉ L(G)" (rojo), explicando que se decide por fila 1, columna n y `Σ → S`.
- Errores en un panel (sin `alert`). Link "← Volver al menú".

## Tests
Ejemplo dorado + rechazos + n = 0 + gramática fuera de FNC + smoke test de `cyk.html` + `cyk-main.js` (el ejemplo precargado muestra "ω ∈ L(G)").

## Aceptación
Todos los tests pasan; no se tocó APD.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
