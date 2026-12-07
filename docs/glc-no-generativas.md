# Eliminación de producciones no generativas — referencia
Fuente: SSL3, Unidad IV, II.2.2.4 (Reglas 1 y 2, Ejemplo 6).

## Definiciones
- No generativa: `A → B` con A, B ∈ N. (`Σ → A` NO lo es: Σ ∉ N.)
- AEF-λ M(G): estados Q = no terminales que aparecen en alguna no generativa; transición λ de A a B por cada `A → B`.
- I (iniciales) = { A ∈ Q / Σ → A ∈ P, o B → αAβ ∈ P con αβ ≠ λ }.
- F (finales) = { A ∈ Q / A → γ ∈ P con γ ∉ N }.
- Nuevos no terminales: `[X1…Xn]` por cada camino SIMPLE en M(G) con X1 ∈ I y Xn ∈ F. Un camino de un solo estado cuenta si X ∈ I ∩ F: `[XX]`. Tope de 500 caminos con aviso.

## Construcción de G'
- Regla 1: toda producción sin símbolos de Q se conserva.
- Regla 2: por cada producción generativa `A → α0 B1 α1 … Bk αk` (Bi ∈ Q):
  - lado izquierdo U ∈ {A} si A ∉ F; {[X…Y] / Y = A} si A ∈ F.
  - cada Vi ∈ {Bi} si Bi ∉ I; {[X…Y] / X = Bi} si Bi ∈ I.
  - se generan TODAS las combinaciones (producto cartesiano). Si un conjunto de opciones queda vacío, la producción desaparece.
- Los no terminales originales que ya no aparecen se omiten del listado final (con una nota).
- Representación interna estructurada: `[ABC]` es UN símbolo opaco; no re-parsear texto entre pasos.

## Traza para el render
No generativas (tachadas) → Q/I/F → diagrama AEF-λ (estado inicial con flecha de entrada, finales con doble círculo, aristas "λ") → lista de caminos/nuevos no terminales → tabla de reemplazos agrupada por producción generativa original → G' final.

## Ejemplo dorado (apunte, Ej. 6)
`Σ→A|B; A→B|C|aB|b; B→C; C→Aa|B`
- Q={A,B,C}; I={A,B}; F={A,C}; nuevos: [AA], [AC], [BC], [ABC].
- G' (15 producciones): `Σ→[AA]|[AC]|[ABC]|[BC]; [AA]→a[BC]|b;` y para cada X ∈ {[AC],[BC],[ABC]} e Y ∈ {[AA],[AC],[ABC]}: `X→Ya` (9 producciones).

## Casos borde
Sin no generativas; ciclos A→B, B→A; camino vacío (producción que desaparece); entrada inválida.
