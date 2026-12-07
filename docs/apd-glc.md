# GLC a partir de un APD — referencia (Tabla 2)
Fuente: SSL3, Unidad IV, I.5.3 y 5.4 (Tabla 2 y Ejemplo 4).

## Precondición: APD propio (APDP)
- Una instrucción `q] write (u, q')` es **impropia** si q' rotula una instrucción `read`. Un APD es propio si no tiene instrucciones impropias.
- Si el APD no es propio: NO aplicar las reglas. Mostrar error listando cada instrucción impropia (`2] write (a,5): el estado 5 rotula un read`) y el aviso "Convertí el APD a propio (Proposición 1) antes de construir la GLC". La conversión automática queda fuera de alcance.
- Cada alternativa de una instrucción cuenta como una instrucción aparte: `1] write (b,1) (b,2)` son dos instrucciones `write (b,1)` y `write (b,2)` con rótulo 1.

## Definiciones
M = (Q, S, U, P, I, F) APD propio. Q = estados que rotulan una instrucción, o aparecen como sucesores, o están en I o F.
- **B = I ∪ { q' / q] write (u, q') ∈ P }** (iniciales y sucesores de writes).
- **N = { N(q, q') / q ∈ B, q' ∈ Q }**.
- Solo importan los conjuntos traverse { T(q, q') / q ∈ B, q' ∈ Q }; L(M) = ∪ T(q, q') con q ∈ I, q' ∈ F.

## Las seis reglas (aplicar solo si hay instrucciones que coincidan)
| Regla | Si M tiene | luego G tiene |
|---|---|---|
| 1 | `q] scan (s, q')`, q ∈ B | `N(q,q') → s` |
| 2 | `q"] scan (s, q')`, q ∈ B (q" cualquier estado que rotule ese scan) | `N(q,q') → N(q,q") s` |
| 3 | `q"] write (u, p)` y `p'] read (u, q')`, q ∈ B | `N(q,q') → N(q,q") N(p,p')` |
| 4 | `q] write (u, p)` y `p'] read (u, q')`, q ∈ B (el rótulo del write es q mismo) | `N(q,q') → N(p,p')` |
| 5 | q ∈ I, q' ∈ F | `Σ → N(q,q')` |
| 6 | I ∩ F ≠ ∅ | `Σ → λ` |
Notas: la regla 1 usa el rótulo del scan = q (debe estar en B). La regla 2 se aplica para CADA q ∈ B y CADA instrucción scan (cualquier rótulo q"). La regla 3 para CADA q ∈ B y CADA par write(u) / read(u) con el mismo símbolo u de pila. La regla 4 solo para los write cuyo propio rótulo está en B.

## Presentación (como la figura del Ejemplo 4 del apunte)
1. B y N: `B = I ∪ {q' / q] write (u,q')} = {…}` (indicar de dónde sale cada elemento) y `N = {N(q,q') / q ∈ B, q' ∈ Q}` listado; `L(M) = T(…)`.
2. Una sección por regla, 1 a 6, con tres columnas: **condición** (`1 ∈ B`), **instrucciones de M que coinciden** (lista con llave, una por producción; en la regla 3 y 4 el par write/read) y **producciones de G** alineadas. Para la regla 5: `q ∈ I; q' ∈ F`; para la 6: `I ∩ F = {…} ≠ ∅`.
3. Si una regla no genera ninguna producción: mostrar **"No se aplica"** con el motivo:
   - R1: "ningún scan tiene rótulo en B".
   - R2: "M no tiene instrucciones scan".
   - R3: "no hay un par write (u) / read (u)".
   - R4: "ningún write tiene su rótulo en B, o no hay read con el mismo símbolo".
   - R5: "no hay (q ∈ I, q' ∈ F)" (I o F vacíos).
   - R6: "I ∩ F = ∅".
4. Gramática G completa: las producciones en orden R1 a R6 (numeradas, con la regla de origen) y el total. NO se simplifica ni se eliminan producciones inútiles (el apunte las mantiene).

## Ejemplos dorados (el texto es el formato del apunte)
### M_dp — lenguaje de doble paréntesis (apunte, Ej. 4; coincide con la figura)
```
1] scan ( ( ,2) ( [ ,3) ( ) ,4) ( ] ,5)
2] write (a,1)
3] write (b,1)
4] read (a,1)
5] read (b,1)
I = {1}   F = {1}
```
B = {1}; N = {N(1,1), N(1,2), N(1,3), N(1,4), N(1,5)}. 12 producciones:
- R1: `N(1,2) → (` · `N(1,3) → [` · `N(1,4) → )` · `N(1,5) → ]`
- R2: `N(1,2) → N(1,1) (` · `N(1,3) → N(1,1) [` · `N(1,4) → N(1,1) )` · `N(1,5) → N(1,1) ]`
- R3: `N(1,1) → N(1,2) N(1,4)` (2] write (a,1) con 4] read (a,1)) · `N(1,1) → N(1,3) N(1,5)` (3] write (b,1) con 5] read (b,1))
- R4: No se aplica (los write 2 y 3 no están en B)
- R5: `Σ → N(1,1)` · R6: `Σ → λ`

### M_cm — imagen especular con marcador central (Unidad IV, 2.2)
```
1] scan (a,2) (b,3) (c,4)
2] write (a,1)
3] write (b,1)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = {1}   F = {4}
```
B = {1}; |N| = 6. 11 producciones:
- R1: `N(1,2) → a` · `N(1,3) → b` · `N(1,4) → c`
- R2: `N(1,2) → N(1,1) a` · `N(1,3) → N(1,1) b` · `N(1,4) → N(1,1) c` · `N(1,5) → N(1,4) a` · `N(1,6) → N(1,4) b`
- R3: `N(1,4) → N(1,2) N(1,5)` · `N(1,4) → N(1,3) N(1,6)`
- R4: No se aplica · R5: `Σ → N(1,4)` · R6: No se aplica (I ∩ F = ∅)
(N(1,1) queda sin producciones propias: es inútil, y debe quedar así. L = { w c w^R }.)

### M_mi — imagen especular no determinístico (Unidad IV, 2.2, Fig. 5)
```
1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = {1}   F = {4}
```
B = {1, 4} (4 es sucesor de los write); |N| = 12. R1: 4; R2: 8; R3: 8; R4: No se aplica; R5: 1; R6: No se aplica. Total 21.
- R1: `N(1,2) → a` · `N(1,3) → b` · `N(4,5) → a` · `N(4,6) → b`
- R2: `N(1,2) → N(1,1) a` · `N(1,3) → N(1,1) b` · `N(1,5) → N(1,4) a` · `N(1,6) → N(1,4) b` · `N(4,2) → N(4,1) a` · `N(4,3) → N(4,1) b` · `N(4,5) → N(4,4) a` · `N(4,6) → N(4,4) b`
- R3: `N(1,4) → N(1,2) N(1,5)` · `N(1,4) → N(1,2) N(4,5)` · `N(1,4) → N(1,3) N(1,6)` · `N(1,4) → N(1,3) N(4,6)` · `N(4,4) → N(4,2) N(1,5)` · `N(4,4) → N(4,2) N(4,5)` · `N(4,4) → N(4,3) N(1,6)` · `N(4,4) → N(4,3) N(4,6)`
- R5: `Σ → N(1,4)`

### APDP del Ejemplo 1 de la Unidad IV (propio; ejercita la Regla 4)
```
1] write (b,1) (b,2) (b,3)
2] write (a,1) (a,3)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = {1, 3, 5}   F = {5}
```
B = {1, 2, 3, 5}; Q = {1,…,5}; |N| = 20. Cantidades: R1: 2; R2: 8; R3: 32; R4: 8; R5: 3; R6: 1 (I ∩ F = {5}).
- R1: `N(3,4) → x` · `N(3,5) → y`
- R4: `N(1,3) → N(1,4)` · `N(1,5) → N(1,4)` · `N(1,3) → N(2,4)` · `N(1,5) → N(2,4)` · `N(1,3) → N(3,4)` · `N(1,5) → N(3,4)` · `N(2,4) → N(1,5)` · `N(2,4) → N(3,5)`
- R5: `Σ → N(1,5)` · `Σ → N(3,5)` · `Σ → N(5,5)` · R6: `Σ → λ`

### APD impropio (debe dar error)
Mismo programa del Ejemplo 1 de la Unidad IV pero con I = {1}, F = {5} y `2] write (a,1) (a,5)`: el estado 5 rotula un `read` → instrucción impropia `2] write (a,5)`. No se aplica ninguna regla.
```
1] write (b,1) (b,2)
2] write (a,1) (a,5)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = {1}   F = {5}
```

## Casos borde
Sin instrucciones scan (R1 y R2 no se aplican); sin pares write/read con el mismo símbolo (R3 y R4 no se aplican); F vacío (R5 no se aplica); varios estados iniciales; estados que solo aparecen como sucesores; read sin write previo; símbolos de entrada `(` `)` `[` `]` (usar el mismo escape que el parser del APD).

## Tests
- Los cinco ejemplos: B, |N|, producciones de cada regla y totales; los tres primeros comparados producción por producción.
- Impropio → error con la lista de instrucciones impropias.
- Opcional: comparar L(M) con L(G) para strings de longitud ≤ 5 usando el simulador del APD y un reconocedor de GLC por punto fijo definido en el propio test (M_dp, M_cm, M_mi).
