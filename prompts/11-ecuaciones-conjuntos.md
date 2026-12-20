# Etapa 11 — Sistemas de ecuaciones de conjuntos (regla de Arden)
Leé AGENTS.md y `docs/ecuaciones-conjuntos.md` (conceptos, reglas previas, reducción paso a paso con las líneas exactas, simplificaciones permitidas, formatos de entrada, presentación y 5 ejemplos dorados). No leas otros docs.

## Alcance
Una página que resuelve sistemas lineales por derecha de ecuaciones de conjuntos mostrando la resolución como en el apunte, a partir de (1) ecuaciones escritas o (2) un AEF armado en el editor gráfico. Fuera de alcance: sistemas lineales por izquierda y AEF con transiciones λ.

## Estructura del repo (respetala)
`js/` está organizado en una carpeta por feature. Creá `js/ecuaciones-conjuntos/` para los módulos nuevos, con prefijo `ec-`, y cargalos en la página con rutas `js/ecuaciones-conjuntos/…`. Reusá SIN MODIFICAR: `js/automatas-finitos/{fa-model,fa-parser,fa-graph-model,fa-graph-editor}.js` y `js/compartido/{curve-geometry,svg-automaton}.js`. Mirá cómo `js/determinizacion-automatas-finitos/aefd-main.js` conecta el editor gráfico y el modelo, y replicá ese cableado.

## Archivos a crear
- `js/ecuaciones-conjuntos/ec-regex.js` — módulo puro: AST de expresiones regulares (símbolo, λ, ∅, concatenación, unión, clausura), constructores con SOLO las simplificaciones del doc, impresión con paréntesis mínimos y detección de λ ∈ L(P).
- `js/ecuaciones-conjuntos/ec-parser.js` — módulo puro: parser del texto del doc, normalización a términos `r X` (desarrollando concatenación sobre unión) y todos los errores del doc con número de línea.
- `js/ecuaciones-conjuntos/ec-system.js` — módulo puro: (a) AEF (modelo de `fa-model`) → sistema de la Proposición 2; (b) reglas previas (trampa de no aceptación, inaccesibles); (c) solver con el orden de eliminación (inverso / directo / manual) que devuelve `steps[]` con las etiquetas y el texto EXACTO del doc, el resultado L y la sustitución hacia atrás. Trazas como datos.
- `js/ecuaciones-conjuntos/ec-render.js`, `js/ecuaciones-conjuntos/ec-main.js`, `ecuaciones.html`, `css/ecuaciones.css` — UI.
Además: tarjeta "Ecuaciones de conjuntos" en el menú (`index.html`, actualizar el contador de simuladores), una línea en el mapa de `AGENTS.md` con el formato de carpetas vigente (`ecuaciones.html + js/ecuaciones-conjuntos/ec-*.js : sistemas de ecuaciones de conjuntos (regla de Arden), desde texto o desde un AEF`) y el README.

## UI
1. Dos pestañas: **Escribir ecuaciones** (textarea con formato del doc, ejemplos 1 a 5) y **Armar el AEF** (el editor gráfico de autómatas finitos con sus botones y un selector de ejemplos que cargan el grafo).
2. Selector de **orden de eliminación** (Inverso / Directo / Manual con lista de incógnitas) y botones **Resolver** y **Paso a paso** (Siguiente / Anterior / Mostrar todo).
3. Sistema numerado (1), (2)… y `L = …` (en modo AEF, con el diagrama del autómata, solo lectura con `svg-automaton.js` si encaja).
4. Paso "Reglas previas" (trampa / inaccesibles) con "No se aplica" cuando no hay cambios.
5. Resolución línea por línea con las etiquetas del apunte; cada línea de "prop.distrib." solo si cambia algo.
6. Resultado `L = …` con botón copiar; notas dinámicas (λ ∈ P → "solución mínima").
7. Errores en un panel (sin `alert`) con los mensajes del doc.
Opcional (omitir si complica): botón "Comprobar" en modo AEF (strings ≤ 6) y el grafo del sistema tras cada eliminación.

## Restricciones y aceptación
Vanilla JS, sin scripts/estilos inline (CSP de GitHub Pages), módulos puros con trazas como datos, cambios mínimos; no tocar ninguna otra página ni los módulos reusados. NO escribas tests nuevos en esta etapa (se hacen después con `prompts/tests.md`); sí corré los tests existentes al terminar y verificá a mano que los ejemplos 1 a 5 reproduzcan las líneas del doc (el Ej. 1 en ambos órdenes).

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
