# Simuladores de Sintaxis y Semántica de Lenguajes

Este repositorio reúne cuatro herramientas web para la materia Sintaxis y
Semántica de Lenguajes:

- **Simulador de Autómatas Push-Down (APD)** — notación `scan` / `write` /
  `read` de la Unidad IV, con edición gráfica del autómata.
- **Simulador CYK** — algoritmo Cocke-Younger-Kasami para gramáticas en
  Forma Normal de Chomsky (FNC), con tabla triangular y traza por celda.
- **Transformaciones de GLC** — eliminación de producciones inútiles, λ y
  no generativas, con la traza de cada iteración.
- **Autómatas finitos** — conversión de un AEF-λ a un AEF no determinístico
  por el método de 3 tablas, con λ-clausura y diagramas.

## Uso (GitHub Pages / cualquier hosting estático)

No requiere build ni servidor: es HTML/CSS/JS plano. Abrí `index.html`
para entrar al menú y elegir un simulador, o subí la carpeta a GitHub
Pages (la raíz del sitio muestra ese mismo menú).

## Pantallas

- `index.html` — menú inicial con las cuatro tarjetas de acceso.
- `apd.html` — simulador de APD.
- `cyk.html` — simulador CYK.
- `glc.html` — transformaciones de GLC.
- `fa.html` — conversión de AEF-λ a AEFND.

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

## Transformaciones de GLC

La pantalla `glc.html` trabaja con gramáticas libres de contexto generales
(no hace falta que estén en FNC) y muestra cada transformación paso a paso,
como en una resolución de parcial. Cada pestaña tiene su propio editor, su
ejemplo y su botón **Resolver**.

### Entrada

Una producción por línea. Se aceptan `→` y `->`, alternativas con `|`, y
`λ`, `lambda` o `ε` para la cadena vacía. `Σ` (o `Sigma`) es el símbolo
distinguido. Convención: mayúscula = no terminal; el resto = terminal.

Los no terminales compuestos que genera la transformación de no generativas
se escriben entre corchetes (`[ABC]`) y cuentan como un solo símbolo; el
parser los reconoce y el texto se puede volver a leer sin perder información.

### Pestaña 1 — Producciones inútiles

Doble marcado del apunte (2.2.3):

- **Marcado T**: `P0 = N0 = ∅`,
  `P(i+1) = { A → α ∈ P / α ∈ (N_i ∪ T)* }` y
  `N(i+1) = { A / A → α ∈ P(i+1) }`, hasta el punto fijo. `P_T` y `N_T`
  son el resultado.
- **Marcado Σ**: `Q1 = { Σ → α ∈ P_T }` y
  `Q(i+1) = Q_i ∪ { A → α ∈ P_T / existe B → βAγ ∈ Q_i }`, hasta el punto
  fijo. `P_Σ` es la gramática útil.
- Si `Σ ∉ N_T`, entonces `L(G) = ∅` y la gramática resultante es vacía.

La tabla muestra cada producción con la primera iteración en que se marcó
(`T1`, `T2`…, `Σ1`, `Σ2`… o `—`) y las inútiles en gris. Al costado se
listan los conjuntos acumulados `T_i`, `N_i`, `Σ_i` y `M_i`.

Ejemplo del apunte:

```
Σ → S
S → AB
S → aS
S → a
B → Sb
C → aC
```

Resultado: `Σ → S`, `S → aS`, `S → a` (útiles); `S → AB`, `B → Sb`,
`C → aC` (inútiles).

### Pestaña 2 — Producciones λ

Algoritmo del apunte (2.2.6):

- `ANUL1 = { A / A → λ }` y
  `ANUL(i+1) = ANUL_i ∪ { A / A → α, α ∈ (ANUL_i)* }`, hasta el punto fijo.
  Cada no terminal nuevo queda justificado por la producción que lo agregó.
- Por cada producción `A → X1…Xn` se generan todas las variantes donde cada
  `Xi` anulable se conserva o se suprime (sin duplicados). Se eliminan las
  producciones λ y las variantes que quedarían como `A → λ`. Si `Σ ∈ ANUL`
  se agrega `Σ → λ`.
- Las producciones unitarias que aparecen como efecto lateral (por ejemplo
  `S → S` al suprimir una `S` de `SS`) **no** se eliminan acá: se avisa que
  corresponde el paso 3.

La pestaña muestra los conjuntos `ANUL_i`, la tabla
"producción original → producciones generadas" (con las λ tachadas) y la
gramática resultante.

### Pestaña 3 — Producciones no generativas

Algoritmo del apunte (2.2.4). Una producción no generativa es `A → B` con
`A, B ∈ N`; `Σ → A` **no** se considera no generativa.

- `M(G) = (Q, N, P', I, F)`, con
  `Q = { A / A → B ó B → A ∈ P; A, B ∈ N }`. Sólo entran los no terminales
  que participan de producciones no generativas (por ejemplo, `T` en `T → a`
  no entra en `Q`).
- `I = { A ∈ Q / Σ → A ∈ P, ó B → αAβ ∈ P con αβ ≠ λ }`.
- `F = { A ∈ Q / A → β ∈ P con β ∉ N }`.
- Los no terminales nuevos son `[X1…Xn]` por cada camino simple de `M(G)`
  desde `I` hasta `F`; los caminos de longitud 0 se escriben `[XX]`.
- **Regla 1**: las producciones que no contienen símbolos de `Q` se conservan
  sin cambios.
- **Regla 2**: por cada producción generativa que contiene algún símbolo de
  `Q` (en el lado izquierdo o en el derecho) se genera
  `U → α0 V1 α1 … Vk αk`. Si el lado izquierdo `A ∈ F`, `U` recorre los
  caminos que terminan en `A`; si no, `U = A`. Cada `Bi ∈ I` se reemplaza por
  los caminos que empiezan en `Bi`; si `Bi ∉ I`, queda `Bi`. Se toma el
  producto cartesiano.

La pestaña muestra el autómata `M(G)` como SVG, los conjuntos `Q`, `I` y `F`,
la tabla de caminos y símbolos nuevos, las producciones conservadas por la
regla 1, los reemplazos de la regla 2 y la gramática resultante. Si hay más de
500 caminos simples se muestra un error en lugar de generar una gramática
inmanejable, y si un estado ya usa corchetes se avisa que el símbolo compuesto
no se puede representar.

### Encadenado de pasos

El botón **Usar en …** pasa el resultado al paso siguiente sólo cuando hay
un resultado válido. El orden recomendado es **λ → no generativas →
inútiles**. El paso se hace con la representación estructurada (no se
re-parsea el texto entre pasos); el editor del paso destino se actualiza
para poder inspeccionar la gramática.

## Autómatas finitos

La pantalla `fa.html` convierte un AEF-λ en un AEF no determinístico con el
método de 3 tablas del apunte (SSL2, Unidad III, II.1.4 y II.1.5).

### Entrada

Una transición por línea:

```
A, 1 -> A
A, λ -> B
B, 0 -> C
I = {A, D}
F = {B}
```

Acepta `->` o `→`, varios destinos separados por coma (`A, a -> B, C`) y
`λ`, `lambda` o `ε` para la transición vacía. Los estados son identificadores
alfanuméricos y cada símbolo es un solo carácter alfanumérico.

### Método

- **λ-clausura** de cada estado por punto fijo. Las líneas se muestran como
  `λ[A] = {A} U λ[B] = {A,B,C}`; si el orden de aparición difiere del ordenado
  se agrega `= {B,C,D}`, y con ciclos λ se muestra el conjunto calculado con la
  nota `ciclo λ: A → B → A`.
- **Tabla 1** — transiciones directas del AEF-λ (`q | símbolos | λ | λ[] | F`).
  La columna `F` ya es `F' = { q / λ[q] ∩ F ≠ ∅ }`.
- **Tabla 2** — `P(λ[q], s)`: unión de `P(r, s)` para cada `r ∈ λ[q]`.
- **Tabla 3** — `P'(q, s) = λ[Tabla 2]`, la tabla de transiciones del AEFND.
  Los estados y los iniciales no cambian (`I' = I`).
- Un desplegable muestra el detalle celda a celda:
  `λ[P(λ[A],1)] = λ[P({A,B,C},1)] = λ[A] = {A,B,C}`.
- Se generan notas dinámicas cuando algún estado pasa a ser final y cuando
  algún estado no tiene transiciones λ.

La página incluye el diagrama del AEF-λ original (aristas λ distinguidas) y el
del AEFND resultante, con los cuatro ejemplos de la cátedra precargados.

## Estructura

- `index.html` — menú inicial
- `apd.html` — página del simulador de APD
- `cyk.html` — página del simulador CYK
- `glc.html` — página de transformaciones de GLC
- `css/style.css` — estilos generales y del APD
- `css/menu.css` — estilos del menú inicial
- `css/cyk.css` — estilos del simulador CYK
- `css/glc.css` — estilos de las transformaciones de GLC
- `css/fa.css` — estilos de la conversión AEF-λ → AEFND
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
- `js/cfg-grammar.js` — parser genérico de GLC (producciones, λ y `[X…Y]`)
- `js/cfg-useless.js` — marcado T y marcado Σ con trazas acumuladas
- `js/cfg-lambda.js` — cálculo de ANUL y expansión de producciones λ
- `js/cfg-nongen.js` — autómata `M(G)`, caminos simples y reglas 1/2
- `js/cfg-render.js` — tablas, conjuntos y gramáticas resultantes de GLC
- `js/cfg-main.js` — integra la pantalla de transformaciones de GLC
- `js/fa-model.js` — modelo compartido de autómata finito (Q, Σ, δ, I, F)
- `js/fa-parser.js` — parser del formato de texto de AEF / AEF-λ
- `js/fa-lambda.js` — λ-clausura, Tablas 1/2/3, F' y AEFND resultante
- `js/fa-render.js` — tablas, notas, detalle celda a celda y diagramas
- `js/fa-main.js` — integra la pantalla AEF-λ → AEFND
- `js/svg-automaton.js` — dibujo SVG compartido de autómatas finitos

## Tests (opcional, para desarrollo)

```
npm install
for f in test/*.js; do node "$f"; done
```

947 tests en total, cubriendo parser y simulador del APD, editor gráfico
(headless), geometría de curvas, lógica de testing, el núcleo y el parser
de gramáticas del CYK, el parser de GLC y las transformaciones de inútiles,
λ y no generativas, el parser y el núcleo de AEF-λ → AEFND (incluida la
equivalencia M ≡ M' sobre strings de longitud ≤ 6) y smoke tests de
integración de `apd.html` + `main.js`, `cyk.html` + `cyk-main.js`,
`glc.html` + `cfg-main.js` y `fa.html` + `fa-main.js`.
