# Etapa 8 — Formas canónicas paso a paso (forma normal y forma estándar)
Leé AGENTS.md y `docs/formas-canonicas.md` (definiciones, ambos caminos paso a paso, nombres de símbolos nuevos, presentación y 7 ejemplos dorados). No leas otros docs.

## Alcance
Dada una GLC, mostrar paso a paso su transformación a (A) forma normal de Chomsky o (B) forma estándar de Greibach, con los pasos y condiciones EXACTOS del doc. Los pasos que no corresponden se muestran como **"No se aplica"** con su motivo.

## Archivos a crear
- `js/fc-bien.js` — pasos 1 a 4 (λ, expansión de Σ, no generativas, inútiles). REUSÁ los módulos puros existentes `cfg-lambda.js`, `cfg-nongen.js` y `cfg-useless.js` y el parser `cfg-grammar.js`: leé sus exports y envolvelos con un adaptador dentro de `fc-bien.js` para obtener la gramática resultante; NO los modifiques. La expansión de Σ es nueva.
- `js/fc-normal.js` — pasos 5 y 6 del camino A.
- `js/fc-standard.js` — recursión por izquierda (SNRI, M, Paso 1, Paso 2 con Z) y sustitución de handles por rondas.
- `js/fc-validate.js` — validadores de bien conformada, FNC y FNG.
- `js/fc-pipeline.js` — orquesta cada camino y devuelve `steps[]`: { id, titulo, fuente, aplica, motivoNoAplica, antes, despues, agregadas, eliminadas, detalle } (el `detalle` lleva M, rondas, conjuntos βi/αj/Z, etc. como DATOS), más el resultado y el veredicto del validador.
- `js/fc-render.js`, `js/fc-main.js`, `fc.html`, `css/fc.css` — UI.
Además: tarjeta "Formas canónicas" en el menú, una línea en el mapa de `AGENTS.md` (`fc.html + js/fc-*.js : formas canónicas (bien conformada, Chomsky, Greibach) paso a paso; reusa cfg-*`) y actualizar el README.

## UI
1. Textarea de gramática (mismo formato que `glc.html`), selector de camino (Forma normal de Chomsky / Forma estándar de Greibach), checkbox "Llevar a bien conformada completa (eliminar todas las no generativas)" solo visible en el camino B, selector de ejemplos (los 7 del doc) y "Resolver paso a paso". Errores en un panel (sin `alert`).
2. Un bloque por paso, con número, título, sección del apunte, explicación corta y la gramática resultante: producciones nuevas con una clase CSS de color, eliminadas tachadas (clase CSS), sin cambios en normal. Si no corresponde: "No se aplica" + motivo.
3. Punto de control "Gramática bien conformada ✓" tras el paso 4.
4. El paso de recursión izquierda se muestra por cada X (M, Paso 1, Paso 2) y el de sustitución por ronda, como en el doc.
5. Al final: Resultado + "✓ La gramática está en forma normal/estándar" o la producción que no cumple. Botón copiar.
Opcional (omitir si complica): renombrar los no terminales compuestos (`[SS]`, `[b]`…) a letras libres solo para mostrar.

## Restricciones y aceptación
Vanilla JS, sin inline (CSP de GitHub Pages), módulos puros con trazas como datos, cambios mínimos; no tocar APD, CYK, GLC, FA, GR ni APD→GLC. NO escribas tests nuevos en esta etapa (se hacen después con `prompts/tests.md`); sí corré los tests existentes al terminar y verificá que los ejemplos dorados del doc se reproduzcan al cargarlos en la UI.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
