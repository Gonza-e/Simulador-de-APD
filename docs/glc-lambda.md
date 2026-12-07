# Eliminación de producciones λ — referencia
Fuente: SSL3, Unidad IV, II.2.2.6.

## Algoritmo
Anulables:
```
ANUL1 = { A ∈ N / A → λ ∈ P }
ANUL(i+1) = ANUL_i ∪ { A ∈ N ∪ {Σ} / A → α ∈ P, α ∈ (ANUL_i)* }
repetir hasta que no cambie ; ANUL = ANUL final
```
(Registrar para cada anulable nuevo la producción que lo justifica.)

Eliminación:
1. Por cada `A → X1…Xn`, generar todas las variantes donde cada Xi ∈ ANUL puede quedar o suprimirse (sin duplicados).
2. Eliminar las producciones λ (y las que quedarían como `A → λ`).
3. Si Σ ∈ ANUL, agregar `Σ → λ`.

Respetar el apunte: el resultado puede contener producciones no generativas como `S → S` (de `SS` suprimiendo una S). NO se eliminan en este paso; se avisa que corresponde aplicar la eliminación de no generativas.

## Ejemplo dorado (apunte, Ej. 8)
`Σ→ABb|ABC; A→aA|λ; B→bB|λ; C→abC|AB`
ANUL1={A,B}; ANUL2={A,B,C}; ANUL3={A,B,C,Σ}.
G': `Σ→ABb|Ab|Bb|b|ABC|AB|AC|BC|A|B|C|λ; A→aA|a; B→bB|b; C→abC|ab|AB|A|B`

## Ejemplo dorado (apunte, Ej. 9)
`Σ→AB|ACA|ab; A→aAa|B|CD; B→bB|bA; C→cC|λ; D→aDc|CC|ABb`
ANUL={C,D,A,Σ}.
G': `Σ→AB|ACA|ab|B|CA|AA|AC|A|C|λ; A→aAa|B|CD|aa|C|D; B→bB|bA|b; C→cC|c; D→aDc|CC|ABb|ac|C|Bb`

## Ejemplo dorado (Gp)
`Σ→S; S→(S)|SS|λ` → G': `Σ→S|λ; S→(S)|SS|()|S` (conserva S→S).
