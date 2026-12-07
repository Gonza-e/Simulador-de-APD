# Etapa 6 — Gramática lineal por derecha ↔ por izquierda
Leé AGENTS.md y `docs/gr-lineal.md` (formas estrictas, tablas de construcción en ambos sentidos, correspondencia de derivaciones y ejemplos dorados). No leas otros docs.

## Archivos a crear
- `js/gr-linear.js` — módulo puro: classify(gramática) → 'derecha' | 'izquierda' | 'ambas' | error; rightToLeft(G); leftToRight(G'); deriveRight/deriveLeft(G, w) (derivación de w por barrido memoizado); mirrorDerivation (usa las producciones mapeadas en orden inverso); accepts(G, w); equivalentUpTo(G1, G2, n). Devuelve resultado + traza como DATOS: filas {produccionOrigen, regla (R1–R5 / L1–L5), produccionDestino}.
- `js/gr-render.js`, `js/gr-main.js`, `gr.html`, `css/gr.css` — UI.
- `test/gr-linear.js`.
Reusá `js/cfg-grammar.js` (parse/format) sin modificarlo. Si no alcanza para validar la forma estricta, hacé la validación en `gr-linear.js`.
Además: tarjeta "Gramáticas regulares" en el menú, una línea en el mapa de `AGENTS.md` (`gr.html + js/gr-*.js : gramáticas regulares, conversión lineal derecha ↔ izquierda`) y actualizar el README. (La página queda lista para sumar luego AEF ↔ gramática regular.)

## UI (en este orden)
1. Textarea de gramática, selector de dirección (Auto / Derecha → Izquierda / Izquierda → Derecha), "Cargar ejemplo" (Ej. 14 y el G' del Ej. 14 para la inversa) y "Convertir". Errores en un panel (sin `alert`).
2. Tipo detectado ("Gramática lineal por derecha ✓"), con aviso si es ambas.
3. Tabla de construcción del apunte (columnas "Si G tiene | luego G' tiene"), la del sentido usado.
4. Tabla de conversión: "Producción de G | Regla | Producción de G'", una fila por producción (con la regla aplicada).
5. Gramática resultante + botón "Usar como entrada" (para volver al otro sentido) y copiar.
6. Derivación de ejemplo: input de ω; muestra la derivación en la gramática original y la espejada en la resultante, con la producción usada en cada paso, como en el apunte. Si ω ∉ L, mensaje claro.
7. Botón "Comprobar equivalencia" (strings hasta longitud 6): muestra ✓ y cuántos strings se compararon y cuántos acepta.
Aclaración visible: "Espejar los lados derechos produce el lenguaje reverso, no el mismo."

## Tests
- Ejemplo 14: G → G' exacto y G' → G devuelve G; derivaciones de aabbb y aab idénticas a las del doc.
- Ejemplos 4 y 6 de la Unidad II (G' por tabla).
- Equivalencia ≤ 6 en los tres ejemplos, en ambos sentidos; ida y vuelta.
- Errores: gramática mixta, Σ en lado derecho, A→λ con A ≠ Σ, más de un terminal, con línea; solo terminales (aviso); no terminal sin producciones; ω ∉ L.

## Restricciones y aceptación
Vanilla JS, sin inline, módulos puros con trazas como datos, cambios mínimos; no tocar APD, CYK, GLC ni FA. Todos los tests pasan.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
