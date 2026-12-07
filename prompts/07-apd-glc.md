# Etapa 7 — GLC a partir de un APD (Tabla 2: aplicar las reglas)
Leé AGENTS.md y `docs/apd-glc.md` (precondición de APD propio, definiciones de B y N, las 6 reglas, formato de presentación, "No se aplica" y los ejemplos dorados). No leas otros docs.

## Alcance
SOLO aplicar las reglas de la Tabla 2 a un APD propio y mostrar el resultado. No simplificar la gramática, no eliminar producciones inútiles y no convertir APD impropios (si el APD no es propio, mostrar el error del doc).

## Archivos a crear
- `js/apdglc.js` — módulo puro: recibe el modelo de APD ya parseado (estados, instrucciones scan/write/read con sus alternativas, I, F) y devuelve { proper, improper[], B, Q, N, reglas[1..6] , productions }. Cada regla devuelve una lista de filas {condición, instrucciones, produccion} y, si no hay ninguna, `aplica: false` con el motivo del doc.
- `js/apdglc-render.js`, `js/apdglc-main.js`, `apd-glc.html`, `css/apdglc.css` — UI.
- `test/apdglc.js`.
Reusá el parser existente del APD (`js/parser.js`): leé su API y su modelo, y construí la entrada del módulo a partir de él. NO lo modifiques ni dupliques el parseo. Si el modelo no expone I, F o las alternativas de cada instrucción, decímelo antes de seguir. El textarea debe aceptar el mismo texto que el editor del APD.
Además: tarjeta "APD → GLC" en el menú, una línea en el mapa de `AGENTS.md` (`apd-glc.html + js/apdglc*.js : construcción de GLC a partir de un APD propio (Tabla 2 de SSL3)`) y actualizar el README. No tocar `apd.html`.

## UI (en este orden)
1. Textarea del APD, selector de ejemplos (M_dp, M_cm, M_mi, APDP del Ejemplo 1, APD impropio) y "Aplicar reglas". Errores en un panel (sin `alert`).
2. Si el APD no es propio: lista de instrucciones impropias y el aviso del doc; no mostrar las reglas.
3. B (con el origen de cada elemento), N listado y L(M) = T(…).
4. Seis secciones, una por regla, en tres columnas (condición | instrucciones que coinciden con llave | producciones de G). Las reglas sin producciones muestran **"No se aplica"** con el motivo.
5. Gramática G completa: producciones numeradas en orden R1 a R6 con la regla de origen, y el total.
Usar notación `N(q,q')` y `Σ`; λ como `λ`.

## Tests
- Los cinco ejemplos dorados del doc: B, |N|, producciones por regla y totales (M_dp, M_cm y M_mi producción por producción; el APDP del Ejemplo 1 por conteos y por las listas de R1, R4, R5, R6).
- APD impropio → error con la instrucción impropia.
- Casos borde del doc (sin scan, sin pares write/read, F vacío, varios iniciales).
- Opcional si es simple: L(M) = L(G) para strings de longitud ≤ 5 en M_dp, M_cm y M_mi.

## Restricciones y aceptación
Vanilla JS, sin inline, módulo puro con trazas como datos, cambios mínimos; no tocar APD (parser incluido), CYK, GLC, FA ni GR. Todos los tests pasan.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
