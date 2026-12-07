# AEF-λ → AEF no determinístico (AEFND) — referencia (método de 3 tablas)
Fuente: SSL2, Unidad III, II.1.4 y II.1.5 (Teorema 2, Ej. 7) + resoluciones de la cátedra (Lambda_Clausura.pdf).

## Definiciones
- AEF-λ: M = (Q, S, P, I, F), P: Q × (S ∪ {λ}) → ℘(Q).
- λ-clausura: λ[q] = {q} ∪ λ[q'] para cada q' con q –λ→ q' (0, 1 o más transiciones λ). Siempre q ∈ λ[q]. Si q no tiene transiciones λ, λ[q] = {q}. λ[∅] = ∅. Para un conjunto: λ[{q1…qk}] = λ[q1] ∪ … ∪ λ[qk].
- Construcción de M' = (Q, S, P', I, F'): mismos Q, S, I.
  - **P'(q, s) = λ[ P( λ[q], s ) ]**.
  - **F' = { q / λ[q] ∩ F ≠ ∅ }** (un estado es final si su λ-clausura incluye un final del AEF-λ).

## Presentación (replicar el formato de la cátedra)
Orden en pantalla: diagrama del AEF-λ → líneas de λ-clausura → Tabla 1 → Tabla 2 → Tabla 3 → (detalle celda a celda, desplegable) → diagrama del AEFND resultante.

**Líneas de λ-clausura** (una por estado, en el orden de los estados):
`λ[A] = {A} U λ[B] = {A,B,C}` · `λ[C] = {C}` · si el orden de aparición difiere del ordenado: `λ[D] = {D} U λ[B] = {D,B,C} = {B,C,D}`.
Con ciclos de λ la recursión no se puede desplegar: calcular por punto fijo y mostrar `λ[A] = {A,B}` con la nota "ciclo λ: A → B → A".

**Tabla 1** — la tabla de transiciones del AEF-λ original + clausura. Columnas: `q | un símbolo por columna | λ | λ[] | F`.
- Celdas de símbolos y de λ: el P directo, sin llaves (`B,C`), vacío si no hay transición.
- Columna `λ[]`: la λ-clausura con llaves (`{A,B,C}`).
- Columna `F`: `1` si λ[q] ∩ F ≠ ∅ (es decir, ya es la F'), vacío si no.

**Tabla 2** — `P(λ[q], s)`. Filas rotuladas `λ[q]`; una columna por símbolo (sin λ) + `F`. Cada celda = unión de P(r, s) de todos los r ∈ λ[q], con llaves (`{A,B}`), vacío si es ∅.

**Tabla 3** — `P'(q, s) = λ[Tabla 2]`. Filas rotuladas `q`; celdas sin llaves (`B,C,D`), vacío si es ∅; columna `F` igual a la de la Tabla 1. Es la tabla de transiciones del AEFND resultante. Los estados iniciales no cambian (I' = I).

**Detalle celda a celda** (desplegable), una línea por (q, s):
`λ[P(λ[A],1)] = λ[P({A,B,C},1)] = λ[A] = {A,B,C}` — si el conjunto intermedio es un solo estado X se escribe λ[X]; si es vacío, `λ[] = {}`.

**Notas explicativas** (cajas de texto, generadas dinámicamente):
1. Si algún estado pasa a ser final: "A y D no son finales en el AEF-λ, pero su λ-clausura incluye un estado final (B), por eso son finales en el AEF resultante."
2. Si algún estado no tiene transiciones λ: "Si un estado no tiene transiciones λ, su λ-clausura es el estado mismo: λ[C] = {C}."

## Ejemplos dorados (de la cátedra; recalculados y verificados)
Transiciones en formato `q, s -> destinos`; `λ` = vacía.

### Ejemplo 1
`A,1->A; A,λ->B; B,1->B; B,0->C; B,λ->C; C,0->D; D,0->B; D,λ->B` · F={B} · I={A, D} (el diagrama tiene dos flechas de entrada; no afecta a las tablas).
Clausuras: λ[A]={A,B,C}; λ[B]={B,C}; λ[C]={C}; λ[D]={B,C,D}. F'={A,B,D}.

Tabla 1:
| q | 1 | 0 | λ | λ[] | F |
|---|---|---|---|---|---|
| A | A | | B | {A,B,C} | 1 |
| B | B | C | C | {B,C} | 1 |
| C | | D | | {C} | |
| D | | B | B | {B,C,D} | 1 |

Tabla 2:
| | 1 | 0 | F |
|---|---|---|---|
| λ[A] | {A,B} | {C,D} | 1 |
| λ[B] | {B} | {C,D} | 1 |
| λ[C] | | {D} | |
| λ[D] | {B} | {B,C,D} | 1 |

Tabla 3:
| | 1 | 0 | F |
|---|---|---|---|
| A | A,B,C | B,C,D | 1 |
| B | B,C | B,C,D | 1 |
| C | | B,C,D | |
| D | B,C | B,C,D | 1 |

### Ejemplo 2
`A,b->C; A,λ->B; B,a->A; B,λ->C; C,a->D; C,b->D; D,a->B; D,λ->B` · I={A} · F={B, D}.
Clausuras: λ[A]={A,B,C}; λ[B]={B,C}; λ[C]={C}; λ[D]={B,C,D}. F'={A,B,D}.

Tabla 1:
| q | a | b | λ | λ[] | F |
|---|---|---|---|---|---|
| A | | C | B | {A,B,C} | 1 |
| B | A | | C | {B,C} | 1 |
| C | D | D | | {C} | |
| D | B | | B | {B,C,D} | 1 |

Tabla 2:
| | a | b | F |
|---|---|---|---|
| λ[A] | {A,D} | {C,D} | 1 |
| λ[B] | {A,D} | {D} | 1 |
| λ[C] | {D} | {D} | |
| λ[D] | {A,B,D} | {D} | 1 |

Tabla 3:
| | a | b | F |
|---|---|---|---|
| A | A,B,C,D | B,C,D | 1 |
| B | A,B,C,D | B,C,D | 1 |
| C | B,C,D | B,C,D | |
| D | A,B,C,D | B,C,D | 1 |

### Ejemplo 3 (a*b*c* con símbolos 1, 2, 3)
`A,1->A; B,2->B; C,3->C; A,λ->B; B,λ->C` · I={A} · F={C}. F'={A,B,C}.
Clausuras: λ[A]={A,B,C}; λ[B]={B,C}; λ[C]={C}.
Tabla 2 — P(λ[q],s): λ[A]: {A},{B},{C}; λ[B]: vacío,{B},{C}; λ[C]: vacío,vacío,{C}.
Tabla 3 — P'(q,s): A: A,B,C | B,C | C; B: vacío | B,C | C; C: vacío | vacío | C. F=1 en las tres.
Detalle: `λ[P(λ[A],1)] = λ[P({A,B,C},1)] = λ[A] = {A,B,C}` · `λ[P(λ[B],1)] = λ[P({B,C},1)] = λ[] = {}` · `λ[P(λ[C],3)] = λ[P({C},3)] = λ[C] = {C}`.

### Ejemplo 4 (parcial 10p.1)
`A,b->E; A,λ->B; B,a->B; B,λ->C; C,b->D; C,λ->E; D,b->C; E,a->E` · I={A} · F={E}. F'={A,B,C,E}.
Clausuras: λ[A]={A,B,C,E}; λ[B]={B,C,E}; λ[C]={C,E}; λ[D]={D}; λ[E]={E}.

Tabla 1:
| q | a | b | λ | λ[] | F |
|---|---|---|---|---|---|
| A | | E | B | {A,B,C,E} | 1 |
| B | B | | C | {B,C,E} | 1 |
| C | | D | E | {C,E} | 1 |
| D | | C | | {D} | |
| E | E | | | {E} | 1 |

Tabla 2:
| | a | b | F |
|---|---|---|---|
| λ[A] | {B,E} | {D,E} | 1 |
| λ[B] | {B,E} | {D} | 1 |
| λ[C] | {E} | {D} | 1 |
| λ[D] | | {C} | |
| λ[E] | {E} | | 1 |

Tabla 3:
| | a | b | F |
|---|---|---|---|
| A | B,C,E | D,E | 1 |
| B | B,C,E | D | 1 |
| C | E | D | 1 |
| D | | C,E | |
| E | E | | 1 |

## Casos borde
Ciclo de λ (A –λ→ B –λ→ A); autómata sin transiciones λ (Tabla 1 con λ[q]={q}, Tabla 3 = P); estados sin transiciones; alfabeto de un símbolo; varios iniciales; entrada inválida (estado o símbolo no declarado) → error con número de línea.

## Verificación por equivalencia (tests)
Simular M (con λ) y M' sobre TODOS los strings del alfabeto de longitud ≤ 6: deben aceptar exactamente lo mismo.

## Formato de entrada de texto
Una transición por línea: `A, a -> B` o con varios destinos `A, a -> B, C`; la vacía se escribe `λ`/`lambda`/`ε`. Más `I = {A}` y `F = {C}`. Estados = identificadores alfanuméricos; símbolos = un carácter alfanumérico (letras o dígitos).
