# AEFND → AEFD (construcción por conjuntos accesibles) — referencia
Fuente: SSL2, Unidad III, II.1.2 (Teorema 1, Ejemplos 1 a 3) + la resolución manual de la cátedra (árbol de conjuntos con "ya analizado").

## Definiciones
- AEFND: M = (Q, S, P, I, F) **sin transiciones λ** (para AEF-λ existe el simulador AEF-λ → AEFND). P ⊆ Q × S × Q; puede haber varios iniciales; transiciones faltantes = conjunto vacío.
- Conjunto accesible: X[λ] = I; X[σ s] = { q' / q –s→ q' para algún q ∈ X[σ] }.
- AEFD resultante Md = (Qd, S, Pd, Id, Fd):
  - Qd = los conjuntos accesibles (solo los alcanzables; **el conjunto vacío cuenta como estado** cuando aparece: es el estado trampa).
  - Estado inicial: el conjunto I.
  - Fd = { X ∈ Qd / X ∩ F ≠ ∅ } (un conjunto es final si contiene algún final del AEFND).
  - Transición: X –s→ X' con X' = ∪ P(q, s) para q ∈ X.
- Alfabeto S = símbolos que aparecen en las transiciones, en orden ascendente de carácter.

## Ejecución (el método de la resolución manual)
1. Raíz: el conjunto I.
2. Se expande cada conjunto en orden de descubrimiento (por niveles), y para cada símbolo s en orden del alfabeto se calcula el conjunto sucesor X'.
3. Si X' es **nuevo**: se agrega como nodo y queda pendiente de expandir. Si X' ya apareció antes: se dibuja igual como hoja, **tachada** y rotulada "ya analizado", y no se expande.
4. El conjunto vacío es un conjunto más: la primera vez es un nodo nuevo y sus sucesores son siempre `{}` (ya analizado).
5. Cuando no quedan pendientes se arma el AEFD: un estado por cada nodo distinto, finales = los que contienen un final del AEFND.
Cada par (conjunto, símbolo) es un **paso**; la secuencia de pasos permite mostrar la ejecución de a uno.

## Presentación
1. **Árbol de conjuntos accesibles**, de izquierda a derecha como en la resolución manual: nodos `{A,B}` (el vacío se escribe `{}`), aristas rotuladas con el símbolo, hojas repetidas tachadas con "ya analizado".
2. **Tabla** del AEFD: filas = estados, columnas = símbolos, columna F con `1` si es final. Los estados se rotulan: conjunto unitario → su nombre (`B`), vacío → `∅`, otros → `{A,B}`.
3. **Diagrama** del AEFD (inicial con flecha, finales con doble círculo) con los mismos rótulos.
4. **Notas** dinámicas: por cada final: "{A,B} es final porque contiene a B"; si hay estado vacío: "∅ es un estado trampa: todas sus transiciones vuelven a ∅".
5. Control de ejecución: "Paso siguiente / Paso anterior / Mostrar todo", que revela el árbol y la tabla paso a paso.

## Ejemplos dorados (formato de texto: `q, s -> destinos`)
### Ej. 1 — el de la resolución manual (con estado trampa)
`A,0->A,B; A,1->B; B,1->A,B` · I={A} · F={B}.
Pasos (8): ({A},0)→{A,B} nuevo · ({A},1)→{B} nuevo · ({A,B},0)→{A,B} ya analizado · ({A,B},1)→{A,B} ya analizado · ({B},0)→{} nuevo · ({B},1)→{A,B} ya analizado · ({},0)→{} ya analizado · ({},1)→{} ya analizado.
AEFD (4 estados):
| | 0 | 1 | F |
|---|---|---|---|
| A | {A,B} | B | |
| {A,B} | {A,B} | {A,B} | 1 |
| B | ∅ | {A,B} | 1 |
| ∅ | ∅ | ∅ | |
Inicial: A. Finales: {A,B} y B. Nota: "{A,B} es final porque contiene a B".

### Ej. 2 — apunte, Ej. 3 (subcadena 0110), sin estado vacío
`A,0->A,B; A,1->A; B,1->C; C,1->D; D,0->E; E,0->E; E,1->E` · I={A} · F={E}.
Orden de descubrimiento: A, AB, AC, AD, ABE, ACE, ADE, AE. 16 pasos: 7 nodos nuevos y 9 "ya analizado".
AEFD (8 estados):
| | 0 | 1 | F |
|---|---|---|---|
| A | AB | A | |
| AB | AB | AC | |
| AC | AB | AD | |
| AD | ABE | A | |
| ABE | ABE | ACE | 1 |
| ACE | ABE | ADE | 1 |
| ADE | ABE | AE | 1 |
| AE | ABE | AE | 1 |
(En la UI los conjuntos se rotulan {A,B}, {A,C}, …; el apunte los escribe pegados.)

### Ej. 3 — varios estados iniciales y estado vacío
`A,a->B; B,b->A` · I={A,B} · F={B}.
Pasos (8): ({A,B},a)→{B} nuevo · ({A,B},b)→{A} nuevo · ({B},a)→{} nuevo · ({B},b)→{A} ya analizado · ({A},a)→{B} ya analizado · ({A},b)→{} ya analizado · ({},a) y ({},b)→{} ya analizado.
AEFD (4 estados): `{A,B}: a→B, b→A` (final, contiene a B) · `B: a→∅, b→A` (final) · `A: a→B, b→∅` · `∅: a→∅, b→∅`. Inicial: {A,B}.

### Ej. 4 — AEFND que ya es determinístico pero incompleto
`A,0->B; B,1->A` · I={A} · F={B}. AEFD: `A: 0→B, 1→∅` · `B: 0→∅, 1→A` (final) · `∅: 0→∅, 1→∅`. Pasos: 6.

## Casos borde
Sin estados o sin estado inicial (error claro); sin transiciones (alfabeto vacío: el AEFD tiene un solo estado, el conjunto I, y se avisa); un estado inicial que también es final; transición λ (error: "usá el simulador AEF-λ → AEFND"); símbolos inválidos (un carácter alfanumérico); transiciones paralelas con varios símbolos entre los mismos estados (una arista con rótulo `0,1`); estados del AEFND no alcanzables (simplemente no aparecen); tope de 128 conjuntos (se corta con aviso "construcción incompleta").

## Tests (etapa posterior, `prompts/tests.md`)
Los 4 ejemplos: pasos, estados, tabla, inicial y finales; casos borde; equivalencia opcional: el AEFND y el AEFD aceptan lo mismo en todos los strings de longitud ≤ 6.
