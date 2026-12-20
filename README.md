# Simuladores de Sintaxis y Semántica de Lenguajes

Este repositorio reúne diez herramientas web para la materia Sintaxis y
Semántica de Lenguajes:

- **Simulador de Autómatas Push-Down (APD)** — notación `scan` / `write` /
  `read` de la Unidad IV, con edición gráfica del autómata.
- **Simulador CYK** — algoritmo Cocke-Younger-Kasami para gramáticas en
  Forma Normal de Chomsky (FNC), con tabla triangular y traza por celda.
- **Transformaciones de GLC** — eliminación de producciones inútiles, λ y
  no generativas, con la traza de cada iteración.
- **Formas canónicas** — transformación paso a paso de una GLC a forma normal
  de Chomsky o a forma estándar de Greibach, con validadores y punto de control
  de bien conformada.
- **Gramáticas regulares** — conversión entre gramática lineal por derecha y
  lineal por izquierda, con la tabla de construcción del apunte, derivación
  espejada y comprobación de equivalencia.
- **APD → GLC** — construcción de una gramática libre de contexto a partir
  de un APD propio, aplicando las seis reglas de la Tabla 2.
- **Autómatas finitos** — conversión de un AEF-λ a un AEF no determinístico
  por el método de 3 tablas, con λ-clausura y diagramas.
- **AEFND → AEFD** — construcción por conjuntos accesibles con editor
  gráfico del AEFND, árbol de conjuntos, tabla y diagrama del determinístico.
- **Reducción de máquinas** — minimización de aceptores, Moore y Mealy por
  particionado, con particiones, códigos, tabla de reemplazo y máquina
  reducida.
- **Ecuaciones de conjuntos** — sistemas lineales por derecha resueltos con
  la regla de Arden, desde ecuaciones escritas o desde un AEF, con reglas
  previas, prop.distrib. y sustitución hacia atrás.

## Uso (GitHub Pages / cualquier hosting estático)

No requiere build ni servidor: es HTML/CSS/JS plano. Abrí `index.html`
para entrar al menú y elegir un simulador, o subí la carpeta a GitHub
Pages (la raíz del sitio muestra ese mismo menú).

## Pantallas

- `index.html` — menú inicial con las diez tarjetas de acceso.
- `apd.html` — simulador de APD.
- `cyk.html` — simulador CYK.
- `glc.html` — transformaciones de GLC.
- `fc.html` — formas canónicas (Chomsky y Greibach) paso a paso.
- `gr.html` — gramáticas regulares (lineal por derecha ↔ por izquierda).
- `apd-glc.html` — construcción de una GLC a partir de un APD propio.
- `fa.html` — conversión de AEF-λ a AEFND.
- `aefd.html` — AEFND → AEFD por conjuntos accesibles, con editor gráfico.
- `red.html` — reducción de máquinas (aceptor, Moore y Mealy) con editor
  gráfico y paso a paso.
- `ecuaciones.html` — sistemas de ecuaciones de conjuntos (regla de Arden)
  desde texto o desde un AEF, con paso a paso.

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

## Formas canónicas

La pantalla `fc.html` transforma una GLC en **forma normal de Chomsky**
(camino A) o en **forma estándar de Greibach** (camino B), mostrando cada
paso con la gramática resultante. Los pasos que no corresponden se muestran
como **“No se aplica”** con su motivo.

### Entrada y caminos

La entrada usa el mismo formato que `glc.html`: una producción por línea,
`→` o `->`, alternativas con `|`, `λ`/`lambda`/`ε` y `Σ` como símbolo
distinguido. Hay un selector de los ejemplos dorados del apunte y un
selector de camino.

- **Camino A — Chomsky:** λ, expansión de Σ, no generativas, inútiles,
  producciones largas y terminales en producciones mixtas.
- **Camino B — Greibach:** λ, expansión de Σ, no generativas, inútiles,
  recursión por izquierda y sustitución de handles no terminales.

En el camino B, el paso de no generativas solo se aplica si hay un ciclo
`X ⇒+ X` o si se marca **“Llevar a bien conformada completa”**. Si no, las
producciones `A → B` se conservan y la sustitución de handles las absorbe,
como en el Ej. 14 del apunte.

### Algoritmos

- **Expansión de Σ:** cada `Σ → α` con `α ∉ N` y `α ≠ λ` se reemplaza por
  `Σ → S0`, `S0 → α`, con un único `S0` nuevo para todas.
- **Producciones largas:** `A → X1…Xk` con `k > 2` se parte en producciones
  binarias con los símbolos nuevos `[X2…Xk]`, `[X3…Xk]`, …
- **Terminales mixtos:** en las producciones de longitud 2, cada terminal
  `x` se reemplaza por `[x]` y se agrega `[x] → x` una sola vez.
- **Recursión por izquierda:** se calcula el grafo de handles, `SNRI` y
  `M = N − SNRI`. Cada `X ∈ SNRI` se procesa en orden inverso de aparición:
  el Paso 1 sustituye handles de `M` y el Paso 2 reemplaza
  `X → βi | Xαj` por `X → βi | βi Z`, `Z → αj | αj Z`.
- **Sustitución de handles:** para cada no terminal, en orden de aparición,
  cada ronda reemplaza `X → Yα` por `X → βα` para cada `Y → β` actual y
  después elimina las producciones inútiles.

### Presentación y validación

Cada paso muestra número, título, sección del apunte, explicación y la
gramática resultante: las producciones nuevas van resaltadas, las eliminadas
tachadas y las demás sin cambios. La recursión por izquierda se detalla por
cada `X` con `M`, Paso 1 y Paso 2 (`β`, `α`, `Z`); la sustitución se detalla
por ronda. Después del paso 4 aparece el punto de control **Gramática bien
conformada** y al final el resultado con el veredicto del validador de FNC o
FNG y un botón para copiar.

Los símbolos compuestos que exige el apunte (`[BA]`, `[b]`, `[(]`) se
generan y muestran como un solo símbolo; el parser de `glc.html` solo acepta
mayúsculas entre corchetes, por lo que esos resultados no están pensados
para volver a cargarse en esa pantalla.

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

## AEFND → AEFD

La pantalla `aefd.html` construye el autómata finito determinístico de un
AEFND **sin transiciones λ** por el método de conjuntos accesibles, con un
editor gráfico para armar la entrada y una resolución paso a paso.

### Entrada

El AEFND se edita visualmente:

- **+ Estado**: agrega un estado con id automático (A, B, C…) editable.
- **+ Transición**: modo conectar al estilo JFLAP; click en un estado y luego
  en otro (o dos veces en el mismo, para un bucle). Los símbolos se piden
  separados por coma (`0,1`) y las transiciones paralelas quedan agrupadas en
  una sola arista con ese rótulo.
- **Inicial ⇄ / Final ⇄**: alternan esas condiciones; se permiten varios
  estados iniciales y finales.
- **Eliminar**, **Restablecer curva** y **Limpiar** operan sobre la selección.

Los cuatro ejemplos del apunte se cargan desde el selector. La opción
**Ver / importar como texto** usa el formato de `fa-parser` (`A, a -> B`,
`I = {A}`, `F = {B}`) para copiar, pegar o importar el autómata.

### Método

Con `M = (Q, S, P, I, F)` y sin transiciones λ:

- `X[λ] = I`.
- `X[σs] = { q' / q –s→ q' para algún q ∈ X[σ] }`.
- Los estados del AEFD son los conjuntos accesibles; el conjunto vacío, si
  aparece, es el estado trampa `∅`.
- El estado inicial es `I`; un conjunto es final si contiene algún final de
  `M`; las transiciones son `X –s→ X'`.

Cada conjunto se expande en orden de descubrimiento y, para cada símbolo en
orden alfabético, se calcula el sucesor. Si el sucesor ya apareció, se dibuja
igual como hoja tachada con la leyenda **"ya analizado"** y no se expande.
La construcción se corta con un aviso si supera los 128 conjuntos.

### Presentación y paso a paso

1. **Árbol de conjuntos accesibles** de izquierda a derecha, con nodos
   `{A,B}` (el vacío `{}`) y aristas rotuladas con el símbolo.
2. **Tabla del AEFD**, con los estados rotulados como en el apunte (unitario →
   nombre, vacío → `∅`, resto → `{A,B}`) y la columna `F`.
3. **Diagrama** de solo lectura, con el estado inicial con flecha y los finales
   con doble círculo.
4. **Notas** dinámicas: justificación de cada estado final y aviso del estado
   trampa.

**Convertir** muestra todo el resultado. **Paso a paso** revela el árbol y la
tabla de a un par `(conjunto, símbolo)` por vez, con **Paso anterior**,
**Paso siguiente** y **Mostrar todo**.

## Reducción de máquinas de estados finitos

La pantalla `red.html` reduce aceptores determinísticos, máquinas de Moore y
máquinas de Mealy con el mismo algoritmo de particionado del apunte (5.4) y
construye la máquina mínima (5.5). La entrada se arma en un editor gráfico
propio, separado del editor del APD y del AEFND.

### Entrada

Tres botones eligen el tipo de máquina:

- **Aceptor**: estados finales con doble círculo; en la tabla, columna `F`.
- **Estados (Moore)**: cada estado se pide con nombre y salida; el nodo se
  rotula `q/salida` y la tabla agrega la columna `Salida`.
- **Transición (Mealy)**: cada transición se pide con entrada y salida; se
  dibuja una arista por transición con rótulo `entrada/salida`.

El editor usa el mismo mecanismo que los demás: **+ Estado**, **+ Transición**
en modo conectar estilo JFLAP (dos clicks en el mismo estado para un bucle),
**Inicial ⇄**, **Final ⇄** (sólo aceptores), **Eliminar**, **Restablecer
curva** y **Limpiar**. Las transiciones se pueden doblar arrastrando y editar
con doble click. En Moore y Mealy se bloquea con un mensaje inline una segunda
transición para el mismo `(estado, entrada)`. Al cambiar de tipo se pide
confirmación en línea y se descarta la máquina actual.

### Método

- `P1` agrupa por salida: para Mealy, la tira de salidas en orden de símbolos;
  para Moore, la salida del estado; para un aceptor, final / no final.
- El **código** de un estado en `Pk` son los números de bloque de sus
  sucesores, en orden de símbolos.
- `P(k+1)` mantiene juntos a los estados del mismo bloque de `Pk` que además
  tienen el mismo código. Se corta cuando la cantidad de bloques no cambia y
  se muestra `P(k+1) = Pk`.
- Cada bloque final es un estado. Un bloque unitario conserva el nombre; uno
  múltiple recibe una letra libre `X, Y, Z, W, V, U, T…`.
- Un aceptor incompleto se completa antes con el estado trampa `∅`.
- Los aceptores no determinísticos se rechazan con la sugerencia de usar
  AEFND → AEFD. Moore y Mealy incompletas se rechazan listando los pares
  `(estado, símbolo)` faltantes.

### Presentación y paso a paso

1. **Paso 0** con el estado trampa y las transiciones agregadas (o
   "No se aplica").
2. **Tabla original** de la máquina.
3. **Particiones** `P1…Pf` con bloques numerados, el código debajo de cada
   estado, la leyenda de salidas de `P1` y la línea `P(k+1) = Pk`.
4. **Nueva tabla** con los estados reemplazados, la nota `agrupo {C,D} = X` y
   las filas repetidas tachadas ("son iguales, borro uno").
5. **Estados inaccesibles** calculados sobre los bloques finales
   ("No se aplica" o la lista descartada).
6. **Máquina reducida** con su tabla y un diagrama de sólo lectura, más el
   aviso "La máquina ya está reducida" cuando corresponde.

**Reducir** muestra todo. **Paso a paso** revela los bloques de a uno con
**Anterior**, **Siguiente** y **Mostrar todo**. La pantalla incluye los siete
ejemplos del apunte: Mealy 6 → 5 y 9 → 5, Moore 3 → 2 y ya reducida, aceptor
8 → 5, aceptor incompleto y aceptor no determinístico.

## Ecuaciones de conjuntos

La pantalla `ecuaciones.html` resuelve sistemas lineales por derecha de
ecuaciones de conjuntos con la regla de Arden, mostrando la resolución línea
por línea como en el apunte.

### Entrada

Dos pestañas:

- **Escribir ecuaciones**: una ecuación por línea (`A = 1A ∪ 0B ∪ λ`).
  Unión con `∪` o `|`, clausura con `*`, concatenación por yuxtaposición,
  paréntesis, `λ`/`lambda`/`ε` y `∅`. Las incógnitas son letras mayúsculas y
  los terminales minúsculas o dígitos. La línea `L = A ∪ B` es opcional (si
  falta, `L` es la primera incógnita definida).
- **Armar el AEF**: editor gráfico de autómatas finitos (el mismo de
  AEFND → AEFD). El sistema se arma con la Proposición 2:
  `E(q) = ∪ V(q,q') E(q') ∪ W(q)`, agrupando los símbolos de varias
  transiciones entre los mismos estados y con `λ` al final si el estado es
  final. No admite transiciones λ: primero hay que pasar a AEFND con el
  simulador AEF-λ → AEFND.

### Método

1. **Reglas previas**: estados trampa de no aceptación (`E(q) = ∅`) y
   estados inaccesibles desde `L`. Cada regla se muestra con sus ecuaciones
   o términos eliminados, o "No se aplica".
2. **Orden de eliminación**: inverso (por defecto: primero las incógnitas
   que no están en `L` en orden inverso de definición, luego las de `L` en
   orden inverso), directo o manual (permutación de las incógnitas vigentes).
3. Por cada incógnita: **Regla de Arden** `X = P X ∪ Q ⇒ X = P* Q` (o "no
   aparece en su lado derecho"), **Reemplazamos X en (m)** con la forma
   factorizada y **prop.distrib.** para desarrollar y volver a agrupar.
   Solo se aplican las simplificaciones del apunte.
4. **Sustitución hacia atrás** cuando `L` tiene varias incógnitas.
5. **Resultado** `L = …` con botón copiar y notas dinámicas (por ejemplo,
   `P contiene λ: P*Q es la solución mínima`).

**Resolver** muestra todo. **Paso a paso** revela la resolución línea por
línea con **Paso anterior**, **Paso siguiente** y **Mostrar todo**. La
pantalla incluye los cinco ejemplos del apunte (Ej. 15, Ej. 10, Ej. 12,
reglas previas y coeficientes regulares).

## Gramáticas regulares

La pantalla `gr.html` convierte una gramática lineal por derecha en una
lineal por izquierda, y viceversa, usando la tabla de construcción del
apunte (Teorema 6, Ejemplo 14). La conversión conserva el lenguaje; no lo
invierte.

### Formas estrictas

- **Lineal por derecha**: `A → aB`, `A → a` y `Σ → λ`.
- **Lineal por izquierda**: `A → Ba`, `A → a` y `Σ → λ`.

`A ∈ N ∪ {Σ}`, `B ∈ N` y `a ∈ T` es un único terminal. `Σ` no aparece en
ningún lado derecho y `λ` solo se admite como `Σ → λ`. Si la entrada no
cumple la forma estricta se muestra el número de línea y el motivo; no se
normaliza automáticamente. Una gramática con solo producciones terminales
es a la vez lineal por derecha y por izquierda, y se avisa que la dirección
Automática aplica derecha → izquierda.

### Tabla de construcción

Derecha → izquierda:

| Si G tiene | luego G′ tiene |
|---|---|
| R1. `Σ → sA` | `A → s` |
| R2. `A → sB` | `B → As` |
| R3. `A → s` | `Σ → As` |
| R4. `Σ → s` | `Σ → s` |
| R5. `Σ → λ` | `Σ → λ` |

La inversa es la misma tabla leída al revés (L1–L5). La pantalla muestra la
tabla del sentido usado y una fila de conversión por cada producción, con
la regla aplicada y la producción resultante.

### Derivación espejada y equivalencia

Para un `ω` de ejemplo se busca una derivación en la gramática de entrada
(barrido memoizado sobre `(no terminal, posición)`; en lineal por izquierda
se lee desde el final) y se muestra la derivación espejada en la resultante.
La derivación espejada usa las producciones mapeadas **en orden inverso**,
como en la figura del apunte. Si `ω ∉ L(G)` se muestra un mensaje claro.

El botón **Comprobar equivalencia** compara todos los strings de longitud
≤ 6 sobre el alfabeto de ambas gramáticas e informa cuántos se compararon y
cuántos acepta cada una. El botón **Usar como entrada** pasa la gramática
resultante al editor y cambia la dirección para volver al otro sentido.

> Espejar los lados derechos (`A → aB` ⇒ `A → Ba`) produce el lenguaje
> reverso `L^R`, no el mismo `L`. La tabla de esta pantalla sí conserva `L`.

La página queda preparada para sumar más adelante la conversión entre
autómata finito y gramática regular.

## APD → GLC

La pantalla `apd-glc.html` construye una gramática libre de contexto a
partir de un APD **propio**, aplicando la Tabla 2 de la Unidad IV (SSL3).
No simplifica la gramática ni convierte autómatas impropios.

### Precondición: APD propio

Una instrucción `q] write (u,q')` es impropia si `q'` rotula una
instrucción `read`. Si el APD no es propio, la pantalla no aplica ninguna
regla: lista cada instrucción impropia y pide convertir el APD a propio
(Proposición 1) antes de continuar. La conversión automática queda fuera
de alcance.

### Conjuntos y lenguaje

Con `M = (Q, S, U, P, I, F)`:

- `Q` son los estados que rotulan una instrucción, aparecen como sucesores
  o están en `I` o `F`.
- `B = I ∪ { q' / q] write (u,q') }`, con el origen de cada elemento.
- `N = { N(q,q') / q ∈ B, q' ∈ Q }`.
- `L(M) = ∪ T(q,q')` con `q ∈ I`, `q' ∈ F`.

### Las seis reglas

| Regla | Si M tiene | luego G tiene |
|---|---|---|
| 1 | `q] scan (s,q')`, `q ∈ B` | `N(q,q') → s` |
| 2 | `q"] scan (s,q')`, `q ∈ B` | `N(q,q') → N(q,q") s` |
| 3 | `q"] write (u,p)` y `p'] read (u,q')`, `q ∈ B` | `N(q,q') → N(q,q") N(p,p')` |
| 4 | `q] write (u,p)` y `p'] read (u,q')`, `q ∈ B` | `N(q,q') → N(p,p')` |
| 5 | `q ∈ I`, `q' ∈ F` | `Σ → N(q,q')` |
| 6 | `I ∩ F ≠ ∅` | `Σ → λ` |

Cada alternativa de una instrucción cuenta como una instrucción aparte. La
pantalla muestra una sección por regla con tres columnas: condición,
instrucciones de M que coinciden y producciones de G. Si una regla no genera
producciones, se muestra **"No se aplica"** con el motivo correspondiente.

### Presentación y alcance

La gramática final se numera en orden R1 a R6, con la regla de origen y el
total. No se eliminan producciones inútiles: por ejemplo, en `M_cm` el no
terminal `N(1,1)` queda sin producciones propias y se conserva, como en el
apunte.

## Estructura

- `index.html` — menú inicial
- `apd.html` — página del simulador de APD
- `cyk.html` — página del simulador CYK
- `glc.html` — página de transformaciones de GLC
- `fc.html` — página de formas canónicas
- `gr.html` — página de gramáticas regulares
- `apd-glc.html` — página de APD → GLC
- `red.html` — página de reducción de máquinas (aceptor, Moore y Mealy)
- `ecuaciones.html` — página de ecuaciones de conjuntos (regla de Arden)
- `css/style.css` — estilos generales y del APD
- `css/menu.css` — estilos del menú inicial
- `css/cyk.css` — estilos del simulador CYK
- `css/glc.css` — estilos de las transformaciones de GLC
- `css/fc.css` — estilos de las formas canónicas
- `css/gr.css` — estilos de gramáticas regulares
- `css/apdglc.css` — estilos de APD → GLC
- `css/fa.css` — estilos de la conversión AEF-λ → AEFND
- `css/aefd.css` — estilos de AEFND → AEFD
- `css/red.css` — estilos de la reducción de máquinas
- `css/ecuaciones.css` — estilos de las ecuaciones de conjuntos
- `js/automatas-pila/parser.js` — traduce la notación del APD (`q] scan (a,2) (b,3)`) al modelo de datos
- `js/automatas-pila/simulator.js` — motor de simulación no determinística (BFS de configuraciones)
- `js/automatas-pila/graph-model.js` — conversión pura modelo <-> elementos de Cytoscape
- `js/automatas-pila/graph-editor.js` — editor gráfico interactivo (Cytoscape + edgehandles)
- `js/compartido/curve-geometry.js` — geometría pura para doblar transiciones arrastrando (estilo JFLAP)
- `js/automatas-pila/test-runner.js` — corre un string o una tanda de strings contra el autómata
- `js/automatas-pila/tree-layout.js` — layout del árbol de configuraciones
- `js/automatas-pila/tree-render.js` — dibuja el árbol (SVG) y la tabla de resultados batch
- `js/automatas-pila/examples.js` — ejemplos precargados del APD (tomados del apunte)
- `js/automatas-pila/main.js` — integra la pantalla del APD
- `js/algoritmo-cyk/cyk.js` — núcleo puro del algoritmo CYK (tabla, traza y aceptación)
- `js/algoritmo-cyk/cyk-grammar.js` — parser y validador de gramáticas en FNC
- `js/algoritmo-cyk/cyk-render.js` — tabla triangular, veredicto y detalle de celdas
- `js/algoritmo-cyk/cyk-main.js` — integra la pantalla CYK
- `js/gramaticas-libres-contexto/cfg-grammar.js` — parser genérico de GLC (producciones, λ y `[X…Y]`)
- `js/gramaticas-libres-contexto/cfg-useless.js` — marcado T y marcado Σ con trazas acumuladas
- `js/gramaticas-libres-contexto/cfg-lambda.js` — cálculo de ANUL y expansión de producciones λ
- `js/gramaticas-libres-contexto/cfg-nongen.js` — autómata `M(G)`, caminos simples y reglas 1/2
- `js/gramaticas-libres-contexto/cfg-render.js` — tablas, conjuntos y gramáticas resultantes de GLC
- `js/gramaticas-libres-contexto/cfg-main.js` — integra la pantalla de transformaciones de GLC
- `js/formas-canonicas/fc-bien.js` — pasos 1 a 4 (λ, expansión de Σ, no generativas, inútiles) con adaptadores sobre `cfg-*`
- `js/formas-canonicas/fc-normal.js` — pasos 5 y 6 del camino A (producciones largas y terminales mixtos)
- `js/formas-canonicas/fc-standard.js` — recursión por izquierda y sustitución de handles del camino B
- `js/formas-canonicas/fc-validate.js` — validadores de bien conformada, FNC y FNG
- `js/formas-canonicas/fc-pipeline.js` — orquesta los caminos y arma los pasos con sus trazas
- `js/formas-canonicas/fc-render.js` — bloques de paso, detalles, checkpoint y resultado final
- `js/formas-canonicas/fc-main.js` — integra la pantalla de formas canónicas
- `js/gramaticas-regulares/gr-linear.js` — clasificación, conversión derecha ↔ izquierda, derivaciones y equivalencia
- `js/gramaticas-regulares/gr-render.js` — tablas de construcción/conversión, derivaciones y resultado de equivalencia
- `js/gramaticas-regulares/gr-main.js` — integra la pantalla de gramáticas regulares
- `js/conversion-automata-pila-gramatica/apdglc.js` — Tabla 2: B, N y producción de las seis reglas a partir del modelo del APD
- `js/conversion-automata-pila-gramatica/apdglc-render.js` — instrucciones impropias, B/N/L(M), reglas y gramática resultante
- `js/conversion-automata-pila-gramatica/apdglc-main.js` — integra la pantalla APD → GLC
- `js/automatas-finitos/fa-model.js` — modelo compartido de autómata finito (Q, Σ, δ, I, F)
- `js/automatas-finitos/fa-parser.js` — parser del formato de texto de AEF / AEF-λ
- `js/automatas-finitos/fa-lambda.js` — λ-clausura, Tablas 1/2/3, F' y AEFND resultante
- `js/automatas-finitos/fa-render.js` — tablas, notas, detalle celda a celda y diagramas
- `js/automatas-finitos/fa-main.js` — integra la pantalla AEF-λ → AEFND
- `js/determinizacion-automatas-finitos/fa-subset.js` — construcción por conjuntos accesibles (AEFND → AEFD), árbol, pasos y tabla
- `js/automatas-finitos/fa-graph-model.js` — conversión pura modelo de AEF <-> elementos de Cytoscape (símbolos agrupados)
- `js/automatas-finitos/fa-graph-editor.js` — editor gráfico del AEFND (Cytoscape + edgehandles)
- `js/determinizacion-automatas-finitos/aefd-render.js` — árbol de conjuntos, tabla, diagrama y notas del AEFD
- `js/determinizacion-automatas-finitos/aefd-main.js` — integra la pantalla AEFND → AEFD
- `js/compartido/svg-automaton.js` — dibujo SVG compartido de autómatas finitos
- `js/reduccion-maquinas/fsm-model.js` — modelo puro de máquina (aceptor, Moore, Mealy), alfabeto, tabla y validaciones
- `js/reduccion-maquinas/fsm-reduce.js` — particionado, códigos, nombres de bloque, reemplazo, inaccesibles y máquina reducida
- `js/reduccion-maquinas/fsm-graph-model.js` — conversión pura modelo de máquina <-> elementos de Cytoscape
- `js/reduccion-maquinas/fsm-graph-editor.js` — editor gráfico de máquinas (Cytoscape + edgehandles)
- `js/reduccion-maquinas/fsm-render.js` — tablas, particiones, reemplazo, inaccesibles y diagrama reducido
- `js/reduccion-maquinas/fsm-main.js` — integra la pantalla de reducción de máquinas
- `js/ecuaciones-conjuntos/ec-regex.js` — AST de expresiones regulares con las simplificaciones del apunte y paréntesis mínimos
- `js/ecuaciones-conjuntos/ec-parser.js` — parser de ecuaciones escritas: términos `r X`, objetivo `L` y errores con número de línea
- `js/ecuaciones-conjuntos/ec-system.js` — AEF → sistema (Prop. 2), reglas previas, solver con Arden/prop.distrib./sustitución hacia atrás
- `js/ecuaciones-conjuntos/ec-render.js` — sistema numerado, reglas previas, resolución paso a paso, resultado, notas y diagrama
- `js/ecuaciones-conjuntos/ec-main.js` — integra la pantalla de ecuaciones de conjuntos (texto y editor gráfico)

## Tests (opcional, para desarrollo)

```
npm install
for f in test/*.js; do node "$f"; done
```

1108 tests en total, cubriendo parser y simulador del APD, editor gráfico
(headless), geometría de curvas, lógica de testing, el núcleo y el parser
de gramáticas del CYK, el parser de GLC y las transformaciones de inútiles,
λ y no generativas, la conversión entre gramáticas lineales por derecha e
izquierda, la construcción de GLC a partir de un APD propio (Tabla 2), el
parser y el núcleo de AEF-λ → AEFND (incluida la equivalencia M ≡ M' sobre
strings de longitud ≤ 6) y smoke tests de integración de `apd.html` +
`main.js`, `cyk.html` + `cyk-main.js`, `glc.html` + `cfg-main.js` y
`fa.html` + `fa-main.js`.
