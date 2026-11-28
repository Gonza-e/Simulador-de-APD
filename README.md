# Simuladores de Sintaxis y Semántica de Lenguajes

Este repositorio reúne dos simuladores web para la materia Sintaxis y
Semántica de Lenguajes:

- **Simulador de Autómatas Push-Down (APD)** — notación `scan` / `write` /
  `read` de la Unidad IV, con edición gráfica del autómata.
- **Simulador CYK** — algoritmo Cocke-Younger-Kasami para gramáticas en
  Forma Normal de Chomsky (FNC), con tabla triangular y traza por celda.

## Uso (GitHub Pages / cualquier hosting estático)

No requiere build ni servidor: es HTML/CSS/JS plano. Abrí `index.html`
para entrar al menú y elegir un simulador, o subí la carpeta a GitHub
Pages (la raíz del sitio muestra ese mismo menú).

## Pantallas

- `index.html` — menú inicial con las dos tarjetas de acceso.
- `apd.html` — simulador de APD.
- `cyk.html` — simulador CYK.

## Simulador de APD

Simulador de Autómatas Push-Down con instrucciones `scan` / `write` /
`read`, basado en la notación de la Unidad IV.

### Notación soportada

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

### Edición del grafo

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

## Simulador CYK

El simulador recibe una gramática en FNC y un string ω, y calcula

```
t[i][j] = { A / A ⇒* a_i a_(i+1) … a_(i+j-1) }
```

para `1 ≤ i ≤ n` y `1 ≤ j ≤ n-i+1`.

- **Caso base** (`j = 1`): `t[i][1] = { A / A → a_i }`.
- **Caso general** (`j ≥ 2`): para `k = 1 … j-1`, se agrega `A` a `t[i][j]`
  si existe `A → BC` con `B ∈ t[i][k]` y `C ∈ t[i+k][j-k]`.
- **Aceptación**: `ω ∈ L(G)` sii existe `Σ → S` con `S ∈ t[1][n]`.
  Para `n = 0` se acepta sii existe `Σ → λ`.

La tabla se dibuja como semi-matriz triangular (filas = inicio `i`,
columnas = longitud `j`). Al hacer clic en una celda se muestran el
substring que cubre y las divisiones `k` con los pares `(B, C)` que
justifican cada no terminal.

### Gramática de entrada

Una producción por línea. Se aceptan `→` y `->`, alternativas con `|`, y
`λ`, `lambda` o `ε` para la cadena vacía. `Σ` (o `Sigma`) es el símbolo
distinguido.

```
Σ → S
S → SS | XY | XZ
Y → SZ
X → (
Z → )
```

Con `ω = (())()` la tabla esperada es:

```
fila 1: X  ∅  ∅  S  ∅  S
fila 2: X  S  Y  ∅  ∅
fila 3: Z  ∅  ∅  ∅
fila 4: Z  ∅  ∅
fila 5: X  S
fila 6: Z
```

`t[1][6] = {S}` y existe `Σ → S`, por lo tanto `ω ∈ L(G)`.

### Convención y validación

- Las **mayúsculas** son no terminales; el resto son terminales.
- Cada símbolo ocupa un solo carácter (igual que en ω).
- Sólo se aceptan producciones en FNC: `Σ → S`, `Σ → λ`, `A → BC`
  (B y C no terminales) y `A → a` (a terminal).
- Si una producción no está en FNC, se muestra el número de línea y el
  motivo. **No** se convierte automáticamente a FNC.
- Un no terminal usado pero sin producciones genera un aviso, no un error.

## Estructura

- `index.html` — menú inicial
- `apd.html` — página del simulador de APD
- `cyk.html` — página del simulador CYK
- `css/style.css` — estilos generales y del APD
- `css/menu.css` — estilos del menú inicial
- `css/cyk.css` — estilos del simulador CYK
- `js/parser.js` — traduce la notación del APD (`q] scan (a,2) (b,3)`) al modelo de datos
- `js/simulator.js` — motor de simulación no determinística (BFS de configuraciones)
- `js/graph-model.js` — conversión pura modelo <-> elementos de Cytoscape
- `js/graph-editor.js` — editor gráfico interactivo (Cytoscape + edgehandles)
- `js/curve-geometry.js` — geometría pura para doblar transiciones arrastrando (estilo JFLAP)
- `js/test-runner.js` — corre un string o una tanda de strings contra el autómata
- `js/tree-layout.js` — layout del árbol de configuraciones
- `js/tree-render.js` — dibuja el árbol (SVG) y la tabla de resultados batch
- `js/examples.js` — ejemplos precargados del APD (tomados del apunte)
- `js/main.js` — integra la pantalla del APD
- `js/cyk.js` — núcleo puro del algoritmo CYK (tabla, traza y aceptación)
- `js/cyk-grammar.js` — parser y validador de gramáticas en FNC
- `js/cyk-render.js` — tabla triangular, veredicto y detalle de celdas
- `js/cyk-main.js` — integra la pantalla CYK

## Tests (opcional, para desarrollo)

```
npm install
for f in test/*.js; do node "$f"; done
```

502 tests en total, cubriendo parser y simulador del APD, editor gráfico
(headless), geometría de curvas, lógica de testing, el núcleo y el parser
de gramáticas del CYK, y smoke tests de integración de `apd.html` +
`main.js` y `cyk.html` + `cyk-main.js`.
