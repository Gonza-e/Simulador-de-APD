# Simulador de Autómatas Push-Down (APD)

Simulador web de Autómatas Push-Down con instrucciones `scan` / `write` / `read`,
basado en la notación de la Unidad IV de Sintaxis y Semántica de Lenguajes.

## Uso (GitHub Pages / cualquier hosting estático)

No requiere build ni servidor: es HTML/CSS/JS plano. Basta con abrir
`index.html` o subir la carpeta a GitHub Pages.

Estructura:
- `index.html` — página principal
- `css/style.css` — estilos
- `js/parser.js` — traduce la notación de texto (`q] scan (a,2) (b,3)`) al modelo de datos
- `js/simulator.js` — motor de simulación no determinística (BFS de configuraciones)
- `js/graph-model.js` — conversión pura modelo <-> elementos de Cytoscape
- `js/graph-editor.js` — editor gráfico interactivo (Cytoscape + edgehandles)
- `js/curve-geometry.js` — geometría pura para doblar transiciones arrastrando (estilo JFLAP)
- `js/test-runner.js` — corre un string o una tanda de strings contra el autómata
- `js/tree-layout.js` — layout del árbol de configuraciones
- `js/tree-render.js` — dibuja el árbol (SVG) y la tabla de resultados batch
- `js/examples.js` — ejemplos precargados (tomados del apunte)
- `js/main.js` — integra todo lo anterior

## Edición del grafo

- **+ Estado**: agrega un estado nuevo (elegís id y tipo scan/write/read).
- **+ Transición**: modo "conectar" al estilo JFLAP — click en un estado y
  luego en otro para crear la transición (pide el símbolo); click en el
  mismo estado dos veces genera un auto-bucle; se puede repetir sin límite.
- Seleccionando una transición aparece un círculo blanco arrastrable (con líneas guía): movelo
  para doblar la curva como en JFLAP. **Restablecer curva** la vuelve a
  dejar automática.
- **Eliminar** funciona tanto para el estado como para la transición
  seleccionada.
- **Inicial ⇄ / Final ⇄**: alternan esas condiciones (soporta varios
  estados iniciales y finales a la vez).

## Tests (opcional, para desarrollo)

```
npm install
for f in test/*.js; do node "$f"; done
```

308 tests en total, cubriendo parser, simulador, editor gráfico (headless),
geometría de curvas, lógica de testing, y un smoke test de integración
completo de `index.html` + `main.js`.

## Notación soportada

```
q] scan (a,q1) (b,q2)      -- explora símbolo de entrada
q] write (u,q1) (u,q2)     -- apila símbolo (siempre aplicable)
q] read (u,q1) (u,q2)      -- desapila símbolo si coincide con el tope
q] scan                    -- estado vacío: sin transiciones, es de detención
I = { q1, q2 }             -- estados iniciales (uno o varios)
F = { q1, q2 }             -- estados finales (uno o varios)
```

Un estado con tipo pero sin ningún par (p.ej. `7] scan`) es válido: funciona
como estado de detención puro (nunca hay instrucción aplicable en él), útil
para marcar un estado sólo de aceptación. El parser avisa con un warning,
no con un error.

Acepta cuando: la entrada fue consumida por completo, la pila quedó vacía,
y el estado alcanzado es final.
