# CYK (Cocke-Younger-Kasami) — referencia
Fuente: SSL3, Unidad IV, anexo del punto 3.2 (Forma Normal de Chomsky).

## Entrada
- Gramática en **Forma Normal de Chomsky (FNC)**: solo `Σ → S`, `Σ → λ`, `A → BC` (B, C no terminales), `A → a` (a terminal).
- String ω = a1…an (cada carácter es un terminal).

## Algoritmo
t[i][j] (1 ≤ i ≤ n, 1 ≤ j ≤ n-i+1) = no terminales A tales que A ⇒* a_i … a_{i+j-1}.
```
PARA i = 1..n:  t[i][1] = { A / A → a_i }
PARA j = 2..n:
  PARA i = 1..(n-j+1):
    t[i][j] = ∅
    PARA k = 1..(j-1):
      t[i][j] ∪= { A / A → BC, B ∈ t[i][k], C ∈ t[i+k][j-k] }
ω ∈ L(G)  sii  existe Σ → S con S ∈ t[1][n]
```
- Celda de decisión: **fila 1, columna n** (t[1][n]).
- n = 0: aceptar sii existe `Σ → λ`.
- Traza por celda: para cada A agregado, guardar (k, B, C) que lo justifican; en el caso base, la producción A → a.

## Parser de gramática
Una producción por línea; `→` o `->`; alternativas con `|`; `λ`/`lambda`/`ε` = vacía; `Σ`/`Sigma` = distinguido. Mayúscula = no terminal, resto = terminal.
Si una producción no está en FNC: error con número de línea y motivo. No hay conversión automática a FNC (fuera de alcance).

## Ejemplo dorado
```
Σ → S
S → SS | XY | XZ
Y → SZ
X → (
Z → )
```
ω = `(())()` → aceptada. Tabla (fila i = inicio, columna j = longitud):
| i \ j | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|
| 1 | {X} | ∅ | ∅ | {S} | ∅ | {S} |
| 2 | {X} | {S} | {Y} | ∅ | ∅ | |
| 3 | {Z} | ∅ | ∅ | ∅ | | |
| 4 | {Z} | ∅ | ∅ | | | |
| 5 | {X} | {S} | | | | |
| 6 | {Z} | | | | | |

Rechazadas con la misma gramática: `(()`, `)(`, `())(`.

## Casos borde
n = 0 con y sin `Σ → λ`; producción fuera de FNC → error útil; no terminal sin producciones → no rompe.
