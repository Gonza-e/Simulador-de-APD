# Simulador de APD / CYK / GLC (SSL, UTN FRRe)
Web estática en HTML/CSS/JS plano, sin build. Se despliega en GitHub Pages.

## Mapa (leer solo lo que toque la tarea)
- index.html : menú inicial con acceso a los simuladores
- apd.html + js/{parser,simulator,graph-model,graph-editor,curve-geometry,test-runner,tree-layout,tree-render,examples,main}.js : simulador de APD
- cyk.html + js/cyk*.js : algoritmo CYK (se crea con `prompts/02-cyk.md`)
- glc.html + js/cfg-*.js : transformaciones de GLC: inútiles, λ, no generativas (se crea con `prompts/03` y `prompts/04`)
- fc.html + js/fc-*.js : formas canónicas (bien conformada, Chomsky, Greibach) paso a paso; reusa `cfg-*`
- gr.html + js/gr-*.js : gramáticas regulares, conversión lineal derecha ↔ izquierda
- apd-glc.html + js/apdglc*.js : construcción de GLC a partir de un APD propio (Tabla 2 de SSL3)
- fa.html + js/fa-*.js : conversión AEF-λ → AEFND (3 tablas; diagramas con js/svg-automaton.js)
- aefd.html + js/fa-subset.js, js/fa-graph-*.js : AEFND → AEFD con editor gráfico
- red.html + js/fsm-*.js : reducción de máquinas de estados finitos (aceptor, Moore, Mealy) con editor gráfico
- docs/ : algoritmo + ejemplos dorados del apunte SSL3, un archivo por módulo (leer SOLO el del módulo en curso)
- prompts/ : prompts por etapa (no leer salvo que se pida)
- test/*.js : un archivo de tests por módulo

## Reglas
- Vanilla JS, sin dependencias nuevas, sin scripts ni estilos inline (CSP de GitHub Pages).
- UI y mensajes en español.
- Lógica en módulos puros (sin DOM) que devuelven resultado + traza de pasos como datos; el render va aparte.
- Cambios mínimos y localizados; no refactorizar código no relacionado.
- No tocar APD al trabajar en CYK/GLC, ni al revés.
- Un módulo = un archivo de tests en test/.

## Comandos
- Un módulo: `node test/<modulo>.js` (correr todos solo al terminar la tarea)
- Todos: `for f in test/*.js; do node "$f"; done`

## No leer
package-lock.json, node_modules/

## Flujo
Antes de escribir código, listá los archivos que vas a crear/modificar y esperá confirmación.
