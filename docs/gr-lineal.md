# Gramática lineal por derecha ↔ lineal por izquierda — referencia
Fuente: SSL2, Unidad III, II.3.3 (Teorema 6, Ejemplo 14) y la tabla de construcción del apunte.

## Formas estrictas (definición del apunte)
- **Lineal por derecha**: solo producciones `A → aB`, `A → a` (A ∈ N ∪ {Σ}, B ∈ N, a ∈ T un único terminal) y `Σ → λ`.
- **Lineal por izquierda**: solo `A → Ba`, `A → a` y `Σ → λ`.
- Σ NO aparece nunca en un lado derecho. λ solo como `Σ → λ`.
- Si la entrada no cumple la forma estricta: error con número de línea y motivo. No se normaliza (fuera de alcance).

## Tabla de construcción derecha → izquierda (la del apunte)
| Si G tiene | luego G' tiene |
|---|---|
| R1. Σ → sA | A → s |
| R2. A → sB | B → As |
| R3. A → s | Σ → As |
| R4. Σ → s | Σ → s |
| R5. Σ → λ | Σ → λ |
Prioridad: si el lado izquierdo es Σ, valen R1 / R4 / R5; si es un no terminal A ≠ Σ, valen R2 / R3.
Ejemplos de R2: `A → aA` ⇒ `A → Aa`; `A → aB` ⇒ `B → Aa`.

## Construcción inversa izquierda → derecha
El apunte afirma la correspondencia uno a uno entre producciones (Teorema 6, "y viceversa") pero solo escribe la tabla en un sentido. La inversa es la MISMA tabla leída al revés:
| Si G' tiene | luego G tiene |
|---|---|
| L1. A → s (A ≠ Σ) | Σ → sA |
| L2. B → As (B ≠ Σ) | A → sB |
| L3. Σ → As | A → s |
| L4. Σ → s | Σ → s |
| L5. Σ → λ | Σ → λ |
(Verificada con el Ej. 14: aplicada sobre G' devuelve exactamente G.)

## Correspondencia de derivaciones (la figura del apunte)
Derivación en G: `Σ ⇒ s1A1 ⇒ s1s2A2 ⇒ … ⇒ s1…skAk ⇒ s1…sk s(k+1)`.
Derivación en G': `Σ ⇒ Ak s(k+1) ⇒ A(k-1) sk s(k+1) ⇒ … ⇒ A1 s2…s(k+1) ⇒ s1 s2…s(k+1)`.
Regla práctica: la derivación en el otro lado usa las producciones mapeadas **en orden inverso**.
Para mostrarla: buscar una derivación de w en la gramática de entrada (barrido con memoización sobre (no terminal, posición); en lineal por izquierda, leyendo desde el final) y mapear cada producción. Si w ∉ L, mostrar el mensaje; si hay varias derivaciones, usar la primera.

## Advertencia (no confundir)
Espejar los lados derechos (`A → aB` ⇒ `A → Ba`) produce el lenguaje REVERSO L^R, no L. Solo coincide cuando L = L^R. Para a*b* daría b*a*. La tabla de arriba SÍ conserva L.

## Ejemplos dorados
### Ejemplo 14 (apunte): L(G) = a*b*
G: `Σ→λ; Σ→aA; Σ→aB; Σ→bB; Σ→a; Σ→b; A→aA; A→aB; B→bB; A→a; B→b`
G': `Σ→λ; A→a; B→a; B→b; Σ→a; Σ→b; A→Aa; B→Aa; B→Bb; Σ→Aa; Σ→Bb`
Mapeo: Σ→λ(R5) · Σ→aA ⇒ A→a(R1) · Σ→aB ⇒ B→a(R1) · Σ→bB ⇒ B→b(R1) · Σ→a(R4) · Σ→b(R4) · A→aA ⇒ A→Aa(R2) · A→aB ⇒ B→Aa(R2) · B→bB ⇒ B→Bb(R2) · A→a ⇒ Σ→Aa(R3) · B→b ⇒ Σ→Bb(R3).
Derivaciones de ω = aabbb:
- G: `Σ ⇒ aA ⇒ aaB ⇒ aabB ⇒ aabbB ⇒ aabbb`
- G': `Σ ⇒ Bb ⇒ Bbb ⇒ Bbbb ⇒ Aabbb ⇒ aabbb`
Derivación corta ω = aab: G: `Σ ⇒ aA ⇒ aaB ⇒ aab`; G': `Σ ⇒ Bb ⇒ Aab ⇒ aab`.
La conversión inversa (G' → G) debe devolver el G original (mismo conjunto de producciones).

### Ejemplo 4 de la Unidad II (lineal por derecha): L = (10)*1
G: `Σ→1B; Σ→1; A→1B; B→0A; A→1`
G' (por tabla): `B→1; Σ→1; B→A1; A→B0; Σ→A1`
(El apunte muestra allí otra G2 por espejado: sirve solo porque L = L^R. No compararla textualmente.)

### Ejemplo 6 de la Unidad II (lineal por derecha): L = 1*000*
G: `Σ→1A; Σ→0B; A→1A; A→0B; B→0B; B→0`
G' (por tabla): `A→1; B→0; A→A1; B→A0; B→B0; Σ→B0`

## Casos borde
- Solo producciones terminales (`Σ→a`, `A→a`): es a la vez lineal por derecha e izquierda; con dirección "Auto" aplicar derecha → izquierda y avisarlo.
- Gramática mixta (hay `A→aB` y `A→Ba`): error "no es lineal pura".
- Σ en un lado derecho, `A→λ` con A ≠ Σ, o lados derechos con más de un terminal: error con línea.
- No terminal sin producciones; solo `Σ→λ`; entrada vacía.

## Verificación (tests)
- Equivalencia: L(G) = L(G') sobre TODOS los strings de longitud ≤ 6 del alfabeto (reconocedores de gramática lineal por derecha/izquierda).
- Ida y vuelta: G → G' → G devuelve el mismo conjunto de producciones.
- Derivación espejada: ω = aabbb y aab del Ejemplo 14 coinciden con las del doc.
