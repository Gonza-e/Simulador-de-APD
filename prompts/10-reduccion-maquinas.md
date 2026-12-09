# Etapa 10 — Reducción de máquinas de estados finitos (aceptor, Moore, Mealy) con editor gráfico
Leé AGENTS.md y `docs/reduccion-maquinas.md` (tipos de máquina, precondiciones, algoritmo de particionado con códigos y numeración, construcción de la reducida, presentación y 7 ejemplos dorados). No leas otros docs.

## Alcance
Una página donde se ARMA una máquina en un editor gráfico (como el del APD), se elige su tipo y se la reduce mostrando el proceso como en la resolución manual: la máquina y su tabla, las particiones P1, P2…, la nueva tabla reemplazando los estados y la máquina reducida. No hace falta simular strings.

## Antes de escribir código
Leé cómo está hecho el editor del APD (`js/graph-editor.js`, `js/graph-model.js`, `js/curve-geometry.js`, y los `<script>` de Cytoscape/edgehandles en `apd.html`). Si ya existen `js/fa-graph-editor.js` y `js/fa-graph-model.js` (etapa 9, AEFND → AEFD), leelos también y seguí el mismo patrón. NO modifiques el editor del APD ni el de FA ni sus tests: implementá el editor de máquinas aparte, reusando solo helpers puros (como `curve-geometry.js`) y los patrones (modo conectar tipo JFLAP, bucle con dos clics en el mismo estado, círculo arrastrable para doblar la curva, restablecer curva). Pedí ids, símbolos y salidas con el mismo mecanismo que usa el editor del APD.

## Archivos a crear
- `js/fsm-model.js` — módulo puro: máquina {tipo: 'aceptor' | 'moore' | 'mealy', estados [{id, salida?}], inicial, finales?, transiciones [{de, a, entrada, salida?}]}, alfabeto inferido, tabla de transiciones, validación (inicial único, determinismo, completitud, salidas presentes).
- `js/fsm-reduce.js` — módulo puro con el algoritmo del doc. Devuelve resultado + traza como DATOS: paso 0 (completar con ∅ en aceptores incompletos), tabla original, particiones P1…Pf con bloques numerados, códigos por estado y leyenda de P1, nombres de bloques (unitario conserva el nombre; con varios estados `X, Y, Z, W…`), tabla de reemplazo con las filas duplicadas marcadas, estados inaccesibles eliminados, máquina reducida y la bandera "ya reducida".
- `js/fsm-graph-model.js` — módulo puro: máquina ⇄ elementos de Cytoscape (Moore: nodo rotulado `q/salida`; Mealy: aristas con rótulo `entrada/salida`, una línea por transición; aceptor: aristas con símbolos `0,1`).
- `js/fsm-graph-editor.js` — editor interactivo con un selector de tipo y las opciones de cada tipo:
  - **Aceptor**: + Estado, + Transición (uno o varios símbolos separados por coma), Inicial ⇄, Final ⇄, Eliminar, Restablecer curva, Limpiar.
  - **Estados (Moore)**: + Estado pidiendo **nombre y salida**, + Transición (entrada), Inicial, Eliminar, Restablecer curva, Limpiar. Bloquear una segunda transición para el mismo (estado, entrada) con mensaje inline.
  - **Transición (Mealy)**: + Estado (nombre), + Transición pidiendo **entrada y salida**, Inicial, Eliminar, Restablecer curva, Limpiar. Mismo bloqueo de duplicados.
  Al cambiar de tipo, la máquina actual se descarta con confirmación en línea (sin `alert`).
- `js/fsm-render.js`, `js/fsm-main.js`, `red.html`, `css/red.css` — UI.
Además: tarjeta "Reducción de máquinas" en el menú (`index.html`, actualizar el contador de simuladores), una línea en el mapa de `AGENTS.md` (`red.html + js/fsm-*.js : reducción de máquinas de estados finitos (aceptor, Moore, Mealy) con editor gráfico`) y el README.

## UI (en este orden)
1. Selector de tipo (tres botones: Aceptor / Estados / Transición), el editor, y un selector de ejemplos (los del doc según el tipo, que cargan el grafo).
2. Botón **Reducir** y botón **Paso a paso** (Siguiente / Anterior / Mostrar todo).
3. **Tabla original** (Mealy: `q', r`; Moore: `q'` + Salida; aceptor: `q'` + F).
4. **Particiones** P1, P2… como en el doc: bloques numerados, debajo de cada estado su código, leyenda de salidas en P1 y la línea final `P(k+1) = Pk`.
5. **Nueva tabla** reemplazando los estados, con la nota "agrupo {C,D} = X" y las filas repetidas tachadas ("son iguales, borro uno", clase CSS).
6. Paso de estados inaccesibles ("No se aplica" o la lista descartada).
7. **Máquina reducida**: diagrama de solo lectura (segunda instancia de Cytoscape, mismos elementos del modelo) y su tabla. Aviso "La máquina ya está reducida" cuando corresponda.
8. Errores en un panel (sin `alert`) con los mensajes del doc: aceptor no determinístico (sugerir convertir con el simulador AEFND → AEFD), máquina incompleta (lista de pares faltantes), sin estado inicial, etc.
Opcional (omitir si complica): botón "Comprobar equivalencia" (strings de longitud ≤ 6).

## Restricciones y aceptación
Vanilla JS, sin scripts/estilos inline (CSP de GitHub Pages), módulos puros con trazas como datos, cambios mínimos; no tocar APD, CYK, GLC, GR, APD→GLC, FA, FC ni AEFD. NO escribas tests nuevos en esta etapa (se hacen después con `prompts/tests.md`); sí corré los tests existentes al terminar y verificá que los ejemplos dorados del doc se reproduzcan al cargarlos.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
