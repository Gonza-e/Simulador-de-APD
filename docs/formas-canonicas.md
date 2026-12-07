# Formas canónicas de GLC: normal (Chomsky) y estándar (Greibach) — referencia
Fuente: SSL3, Unidad IV, II.3 (3.1 bien conformadas, 3.2 forma normal, 3.3 forma estándar; Ej. 10 a 14) y II.2.2 (transformaciones).

## Supuestos (VERIFICAR contra el PDF: algunos símbolos se perdieron al extraer el texto)
- Σ nunca aparece en un lado derecho.
- **Bien conformada**: `Σ → λ`, `Σ → A` (A ∈ N) y `A → α` con A ∈ N, α ∈ (N∪T)* − N, α ≠ λ; todas las producciones útiles. Es decir: Σ solo tiene `Σ → λ` o `Σ → A`; no hay λ ni producciones no generativas entre no terminales. (Consistente con los ejemplos 10, 11 y 14 del apunte, donde Σ solo tiene `Σ → A`.)
- **Forma normal (FNC)**: `Σ → λ`, `Σ → A`, `A → BC` (A, B, C ∈ N), `A → a` (a ∈ T).
- **Forma estándar (FNG)**: `Σ → λ`, `Σ → A`, `A → aα` (A ∈ N, a ∈ T, α ∈ (N∪T)*): todas las producciones de no terminales empiezan con un terminal (handle terminal).
- Nombres de símbolos nuevos: recursión izquierda → letras libres de Z hacia atrás (Z, Y, X, W…; si se acaban, Z1, Z2…); expansión de Σ → la letra S si está libre; si no, la siguiente letra libre hacia atrás (R, Q, P…) y, agotadas, S1, S2…; forma normal → `[X2…Xk]` y `[x]` como en el apunte (concatenación de los nombres de símbolos; los nombres compuestos pueden anidarse, p. ej. `[[SS])]`); no generativas → `[X…Y]` como en el módulo anterior.
- Símbolos nuevos y sus producciones compartidas: si dos producciones generan el mismo `[BA]`, se crea una sola vez.
- Los símbolos `[b]`, `[(]`, `[)]`, `[[SS])]` no son re-parseables por `cfg-grammar.js` (que no se modifica): se generan y se muestran igual; el botón copiar usa la notación mostrada. Los nombres nuevos se eligen siempre entre letras libres (contando los símbolos creados en pasos anteriores).
- Tope de 500 producciones en cualquier paso, con aviso.

## Camino A — Forma normal de Chomsky
1. **Eliminar producciones λ** (II.2.2.6; reusar el módulo de λ). No se aplica si no hay `A → λ` con A ≠ Σ.
2. **Expandir las producciones de Σ**: cada `Σ → α` con α ∉ N y α ≠ λ pasa a `Σ → S0`, `S0 → α` (un solo S0 nuevo para todas) (Prop. 2, expansión). No se aplica si Σ solo tiene `Σ → A` y/o `Σ → λ`.
3. **Eliminar producciones no generativas** (II.2.2.4; reusar el módulo de no generativas). No se aplica si no hay `A → B` con A, B ∈ N.
4. **Eliminar producciones inútiles** (II.2.2.3; reusar el módulo de inútiles). No se aplica si todas son útiles.
   → Punto de control: "Gramática bien conformada ✓" (validador).
5. **Expandir producciones largas** (3.2, parte 1): por cada `A → X1 X2 … Xk` con k > 2, nuevos no terminales `[X2…Xk], [X3…Xk], …, [X(k-1)Xk]` y
   `A → X1 [X2…Xk]; [X2…Xk] → X2 [X3…Xk]; …; [X(k-1)Xk] → X(k-1) Xk`.
6. **Reemplazar terminales en producciones mixtas** (3.2, parte 2): en las producciones de longitud 2 que contienen terminales (`A → bC`, `A → Bc`, `A → bc`) se cambia cada terminal x por `[x]` y se agrega `[x] → x` (una sola vez por terminal). `A → a` no se toca.
   → Resultado: gramática en forma normal + validador.

## Camino B — Forma estándar de Greibach
1. λ, 2. expansión de Σ, como arriba.
3. **No generativas**: solo se aplica si hay un ciclo de producciones no generativas (X ⇒+ X por reglas `A → B`) o si el usuario marca "llevar a bien conformada completa". Si no, se dejan: la sustitución las absorbe (como en el Ej. 14 del apunte, que conserva `A → B`, `B → C`).
4. **Eliminar inútiles** (siempre; no se aplica si no hay).
5. **Eliminar recursión por izquierda** (3.3.2):
   - Handle = primer símbolo del lado derecho. Grafo de handles: arista X → Y si X → Yα con Y ∈ N. Recursivos por izquierda (SNRI) = los que están en un ciclo (Σ nunca).
   - M = N − SNRI. Cada X ∈ SNRI se procesa en **orden inverso de aparición** en la gramática (ese orden reproduce el Ej. 14), y luego X pasa a M:
     - **Paso 1**: mientras X tenga `X → Yα` con Y ∈ M, sustituir por `X → βα` para cada `Y → β` (repetir).
     - **Paso 2** (Prop. 7): X queda con `X → β1…βn` (no recursivas) y `X → Xα1…Xαm` (recursivas). Se reemplazan por `X → βi`, `X → βi Z`, `Z → αj`, `Z → αj Z` (Z nuevo). Si n = 0 las reglas de X son inútiles (se eliminan en el siguiente control).
   - No se aplica si SNRI = ∅.
   - Al terminar este paso se eliminan las producciones inútiles que hayan quedado, y eso se registra en el detalle del paso (en el Ej. 13 desaparece B).
6. **Sustituir handles no terminales** (3.3.1): para cada no terminal X en orden de aparición (sin Σ): mientras X tenga producciones con handle no terminal, **ronda**: cada `X → Yα` se reemplaza por `X → βα` para cada `Y → β` actual. Tras cada ronda se eliminan las producciones inútiles (en el Ej. 11 las reglas B quedan inútiles). Se conserva `Σ → A`. No se aplica si todas las producciones ya empiezan con terminal.
   → Resultado: gramática en forma estándar + validador.

## Presentación (paso a paso)
Las producciones se agrupan por lado izquierdo, en orden de aparición, para leer los pasos; para comparar se tratan como conjuntos.
Un bloque por paso con: número y título, sección del apunte, una explicación corta de lo que se hizo, y la gramática resultante marcando producciones nuevas (clase de color), eliminadas (tachadas) y sin cambios. Si el paso no corresponde: **"No se aplica"** + motivo (frases de arriba) y la gramática igual. Los pasos 1 a 4 indican "detalle completo en el simulador de transformaciones de GLC". El paso de recursión izquierda detalla por cada X: M, Paso 1 (qué sustituciones), Paso 2 (conjuntos βi, αj, Z) y las reglas resultantes. El paso de sustitución detalla cada ronda. Al final: **Resultado** + "✓ La gramática está en forma normal/estándar" (validador, con la producción incumplida si falla).

## Ejemplos dorados
### Ej. 10 (FNC; ya bien conformada)
Entrada: `Σ→λ; Σ→A; A→ABBA; A→a; B→bCb; C→c`. Pasos 1 a 4: No se aplica.
Paso 5: `A→A[BBA]; [BBA]→B[BA]; [BA]→BA; B→b[Cb]; [Cb]→Cb` (más `Σ→λ; Σ→A; A→a; C→c`).
Paso 6: `B→[b][Cb]; [Cb]→C[b]; [b]→b`.
Resultado: `Σ→λ; Σ→A; A→A[BBA]; [BBA]→B[BA]; [BA]→BA; A→a; B→[b][Cb]; [Cb]→C[b]; [b]→b; C→c`.

### FNC con λ y ciclo (calculado a mano; depende del nombre `[SS]`)
Entrada: `Σ→S; S→(S)|SS|λ`.
- Paso 1: `Σ→S|λ; S→(S)|SS|()|S`.
- Paso 2, 4: No se aplica. Paso 3: `S→S` es no generativa; Q={S}, I={S}, F={S}, nuevo `[SS]`: `Σ→λ; Σ→[SS]; [SS]→([SS]); [SS]→[SS][SS]; [SS]→()`.
- Paso 5: `[SS]→([[SS])]; [[SS])]→[SS])` · Paso 6: `[SS]→[(][[SS])]; [[SS])]→[SS][)]; [SS]→[(][)]; [(]→(; [)]→)`.
- Resultado: `Σ→λ; Σ→[SS]; [SS]→[(][[SS])] | [SS][SS] | [(][)]; [[SS])]→[SS][)]; [(]→(; [)]→)`.

### Ej. 11 (FNG por sustitución, sin recursión izquierda)
Entrada: `Σ→A; A→Ba|Ca; B→Cb|CAb; C→cC|c`. Pasos 1 a 5: No se aplica.
Ronda 1 sobre A: `A→Ba` ⇒ `A→Cba | CAba`; `A→Ca` ⇒ `A→cCa | ca`. Inútiles: `B→Cb`, `B→CAb`.
Ronda 2 sobre A: `A→Cba` ⇒ `A→cCba | cba`; `A→CAba` ⇒ `A→cCAba | cAba`.
Resultado: `Σ→A; A→cCa | ca | cCba | cba | cCAba | cAba; C→cC | c`.

### Ej. 12 (recursión izquierda directa)
Entrada: `Σ→A; A→AbA|a`. SNRI={A}; M=∅. Paso 2 con Z: no recursivas {a}, α={bA}.
Resultado: `Σ→A; A→a | aZ; Z→bA | bAZ`.

### Ej. 13 (recursión indirecta; calculado a mano)
Entrada: `Σ→A; A→Ba|a; B→Ab`. SNRI={A,B}; M=∅; orden: B, A.
- X=B: Paso 1 no hay (M=∅); Paso 2 no hay recursión directa (B→Ab); M={B}.
- X=A: Paso 1: `A→Ba` con B∈M ⇒ `A→Aba`; Paso 2: β={a}, α={ba}, Z: `A→a|aZ; Z→ba|baZ`. B queda inútil y se elimina.
Resultado: `Σ→A; A→a | aZ; Z→ba | baZ` (L = a(ba)*).

### Ej. 14 (recursión izquierda con producciones no generativas)
Entrada: `Σ→A; A→AaB|B; B→BaC|C; C→c`. Paso 3: No se aplica (no hay ciclos).
SNRI={A,B}; M={C}; orden: B, A.
- X=B: Paso 1: `B→C` ⇒ `B→c`. Paso 2 (Z): `B→c | cZ; Z→aC | aCZ`. M={C,B}.
- X=A: Paso 1: `A→B` ⇒ `A→c | cZ`. Paso 2 (Y): `A→c | cZ | cY | cZY; Y→aB | aBY`.
Paso 6: No se aplica. Resultado: `Σ→A; A→c | cZ | cY | cZY; B→c | cZ; C→c; Z→aC | aCZ; Y→aB | aBY`.

### Solo Σ → λ (caso borde: ya está en la forma)
Entrada: `Σ→λ`. En ambos caminos todos los pasos: No se aplica. Resultado: `Σ→λ`; el validador confirma forma normal y forma estándar.

## Casos borde
Gramática ya en la forma pedida (todos los pasos "No se aplica", resultado idéntico); Σ en un lado derecho (error con línea); L(G) = ∅ (Σ no productiva → aviso, no hay forma canónica); solo `Σ → λ`; ciclo `A → A`/`A → B, B → A` en FNG (activa el paso 3); recursión izquierda indirecta (Ej. 13); un no terminal cuyas reglas son todas recursivas (se vuelven inútiles); entrada inválida con línea; tope de 500 producciones.

## Validadores
FNC y FNG según las formas de arriba; devuelven la primera producción que no cumple.

## Tests (se hacen en la etapa posterior, `prompts/tests.md`)
Los siete ejemplos de este doc como pasos y resultado (comparar como conjuntos de producciones), validadores sobre todos los resultados y casos borde. Opcional: equivalencia de lenguaje entre entrada y resultado para strings de longitud ≤ 5 con un reconocedor de GLC por punto fijo definido en el test.