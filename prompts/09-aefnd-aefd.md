# Etapa 9 — AEFND → AEFD con editor gráfico del autómata
Leé AGENTS.md y `docs/aefnd-aefd.md` (algoritmo, ejecución, presentación y 4 ejemplos dorados). No leas otros docs.

## Alcance
Una página donde se ARMA un AEFND en un editor gráfico (como el del APD) y se lo convierte a AEFD mostrando la ejecución: árbol de conjuntos accesibles con "ya analizado", tabla y diagrama final. NO hace falta simular strings.

## Antes de escribir código
Leé cómo está hecho el editor del APD (`js/graph-editor.js`, `js/graph-model.js`, `js/curve-geometry.js`, y los `<script>` de Cytoscape/edgehandles en `apd.html`) y el modelo y render de autómatas finitos existentes (`js/fa-model.js`, `js/fa-parser.js` y el helper de diagramas que usa `fa.html`). Reusá lo reusable SIN MODIFICAR el editor del APD ni sus tests: `curve-geometry.js` y los patrones de `graph-editor.js` (modo conectar tipo JFLAP, bucle al hacer clic dos veces en el mismo estado, círculo arrastrable para doblar la curva, restablecer curva). Si extraer código compartido implica tocar el APD, mejor implementá el editor de FA aparte siguiendo el mismo patrón.

## Archivos a crear
- `js/fa-subset.js` — módulo puro (sobre `fa-model`): `subsetConstruction(nfa)` devuelve el AEFD (fa-model), los conjuntos descubiertos en orden, `steps[]` (cada par (conjunto, símbolo): conjunto sucesor, nuevo / ya analizado), el árbol {nodos, aristas}, la tabla, las razones de cada final y los warnings (tope de 128 conjuntos). Valida: sin estado inicial, sin estados, transición λ, símbolos inválidos.
- `js/fa-graph-model.js` — módulo puro: fa-model ⇄ elementos de Cytoscape (transiciones paralelas entre los mismos estados = una arista con rótulo `0,1`), análogo a `graph-model.js`.
- `js/fa-graph-editor.js` — editor interactivo con los botones: **+ Estado** (id automático A, B, C… editable), **+ Transición** (modo conectar; pide el/los símbolos separados por coma; clic dos veces en el mismo estado = bucle), **Inicial ⇄**, **Final ⇄** (varios iniciales y finales permitidos), **Eliminar** (estado o transición seleccionada), **Restablecer curva**, **Limpiar**. Pedí ids y símbolos con el mismo mecanismo que usa el editor del APD.
- `js/aefd-render.js`, `js/aefd-main.js`, `aefd.html`, `css/aefd.css` — UI.
Además: tarjeta "AEFND → AEFD" en el menú (`index.html`, actualizar el texto "Seis simuladores" a "Siete" y el badge de novedad), una línea en el mapa de `AGENTS.md` (`aefd.html + js/fa-subset.js, js/fa-graph-*.js : AEFND → AEFD con editor gráfico`) y el README.

## UI (en este orden)
1. Editor gráfico del AEFND + selector de ejemplos (los 4 del doc, que cargan el grafo) + opcional "Ver/importar como texto" (formato de `fa-parser`, solo para copiar/pegar).
2. Botón **Convertir** y botón **Paso a paso** (Paso siguiente / Paso anterior / Mostrar todo).
3. **Árbol de conjuntos accesibles** de izquierda a derecha como en la resolución manual: nodos `{A,B}` (vacío `{}`), aristas con el símbolo, hojas repetidas tachadas con "ya analizado" (clase CSS). Reusá `tree-layout.js`/`tree-render.js` solo si su API encaja sin modificarlos; si no, un layout simple propio.
4. **Tabla** del AEFD (estados, símbolos, F) con rótulos: unitario → nombre, vacío → ∅, otros → {A,B}.
5. **Diagrama** del AEFD (solo lectura, con el helper de diagramas existente): inicial con flecha, finales con doble círculo.
6. Notas dinámicas (finales con su justificación, estado trampa ∅). Errores en un panel (sin `alert`).
En modo paso a paso, el árbol y la tabla se revelan hasta el paso actual.

## Restricciones y aceptación
Vanilla JS, sin scripts/estilos inline (CSP de GitHub Pages), módulos puros con trazas como datos, cambios mínimos; no tocar APD, CYK, GLC, GR, APD→GLC ni `fa.html` (salvo el helper de diagramas si hace falta compartirlo sin cambiar su comportamiento). NO escribas tests nuevos en esta etapa (se hacen después con `prompts/tests.md`); sí corré los tests existentes al terminar y verificá que los 4 ejemplos dorados se reproduzcan al cargarlos.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
