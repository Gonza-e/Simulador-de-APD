# Etapa 4 — GLC (B): producciones no generativas
Leé AGENTS.md y `docs/glc-no-generativas.md`. Reusá `js/cfg-grammar.js`, `cfg-render.js` y `glc.html` de la etapa 3. No leas otros docs.

## Archivos
- Crear `js/cfg-nongen.js` (módulo puro, resultado + traza) y `test/cfg-nongen.js`.
- Modificar mínimamente `glc.html`, `cfg-render.js`, `cfg-main.js`, `css/glc.css` para agregar la pestaña "No generativas".

## UI (en este orden)
1. Gramática original con las no generativas TACHADAS (clase CSS) y `Σ → A` resaltada como generativa.
2. Conjuntos Q, I, F.
3. Diagrama del AEF-λ (solo lectura): estados = no terminales de Q, flechas "λ", flecha de entrada en iniciales, doble círculo en finales. Revisá cómo se carga Cytoscape en `apd.html` y reutilizá ese mecanismo; si es incómodo, SVG con layout circular.
4. Lista de nuevos no terminales `[X…Y]` (caminos).
5. Tabla de reemplazos agrupada por producción generativa original (producción → llave → producciones generadas).
6. Gramática final G'.

## Tests
Ejemplo dorado de docs/glc-no-generativas.md + casos borde del doc.

## Aceptación
Todos los tests pasan; no se tocó APD, CYK ni las pestañas de la etapa 3 más allá de registrar la nueva pestaña.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
