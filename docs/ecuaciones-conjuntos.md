# Sistemas de ecuaciones de conjuntos (regla de Arden) — referencia
Fuente: SSL2, Unidad III, II.3.1 (conjuntos finales, Proposiciones 1 y 2, Ej. 10 y 12) y II.3.4 (reducción y solución de sistemas, Regla de Arden, Ej. 15).

## Conceptos
- **Conjunto final** E(q) = { α ∈ S* / q –α→ q' para algún q' ∈ F }. L(M) = ∪ E(q) para q ∈ I (con un solo inicial, L(M) = E(q0)).
- **Sistema asociado a un AEF** (Prop. 2): para cada estado q, `E(q) = ∪ V(q,q') E(q')  ∪  W(q)`, con V(q,q') = símbolos de las transiciones q → q' y W(q) = λ si q es final, ∅ si no. En el simulador el estado q se escribe como incógnita `q`.
- **Sistema lineal por derecha**: cada ecuación es una unión de términos `r X` (r expresión regular, X incógnita al final) y términos constantes `r`.
- **Regla de Arden**: `X = P X ∪ Q  ⇒  X = P* Q` (P* Q es la solución; si λ ∈ P es la solución mínima).
- Fuera de alcance: sistemas lineales por izquierda (`X = X P ∪ Q`) y AEF con transiciones λ.

## Reglas previas del apunte (se muestran como paso; "No se aplica" si no corresponden)
1. **Estados trampa de no aceptación**: si E(q) = ∅ (ninguna rama llega a una constante), se elimina su ecuación y los términos que contienen esa incógnita en las demás.
2. **Estados inaccesibles**: se omiten las ecuaciones de las incógnitas que no intervienen (directa o indirectamente) en las incógnitas de L.
Se aplican en este orden. Si la incógnita de L resulta con E = ∅, el resultado es `L = ∅`.

## Reducción (apunte 3.4)
1. **Orden de eliminación** (selector): *inverso* (por defecto): primero las incógnitas que no están en L en orden inverso de definición, luego las de L en orden inverso (para Ej. 15: C, B, A); *directo*: las que no están en L en orden de definición y luego las de L (B, C, A); *manual*: lista que da el usuario (debe ser permutación de las incógnitas vigentes).
2. Por cada incógnita X en ese orden:
   - **Regla de Arden en (n)**: se agrupan en la ecuación los coeficientes de X, `X = P X ∪ Q`, y se obtiene `X = P* Q`. Q se escribe entre paréntesis si tiene ≥ 2 términos. Si X no aparece en su propio lado derecho: se indica "X no aparece en su lado derecho" y `X = Q`.
   - **Reemplazamos X en (m)** para cada ecuación aún sin resolver que contiene X: el término `c X` pasa a `c P*(Q)` (forma factorizada; si X no tenía Arden, `c(Q)`). Si Q tiene un solo término ya queda desarrollado.
   - **prop.distrib.**: se desarrolla (`1B ∪ 11*1A ∪ 11*0B`) y se vuelve a agrupar (`(1 ∪ 11*0)B ∪ 11*1A`); cada línea solo se muestra si cambia algo. Agrupar = coeficientes de la propia incógnita primero (forma de Arden), luego las otras incógnitas en orden de aparición, luego las constantes como términos separados.
3. Cuando queda una sola incógnita de L, la regla de Arden da su forma cerrada. Si L tiene varias incógnitas (p. ej. L = A ∪ B) o una de L se eliminó antes: **sustitución hacia atrás** (se reemplaza cada incógnita ya cerrada en las que dependen de ella) hasta que todas las de L son constantes.
4. **L = …** unión de las expresiones cerradas.
Las ecuaciones se numeran (1), (2)… en orden de definición; los resultados de Arden no llevan número nuevo.

## Simplificaciones permitidas (solo estas, para que el resultado coincida con el apunte)
∅α = α∅ = ∅ · ∅ ∪ α = α · λα = αλ = α · λ* = ∅* = λ · (α*)* = α* · α ∪ α = α (duplicados, conservando el orden de aparición). No se aplican otras identidades (por ejemplo no se compacta `11*` en `1+` ni `(λ ∪ 1)*` en `1*`).

## Entrada 1: escribir las ecuaciones
Una por línea: `A = 1A ∪ 0B ∪ λ`. Unión: `∪` o `|`; clausura `*`; concatenación por yuxtaposición; paréntesis; `λ`/`lambda`/`ε`; `∅`. Incógnitas = una letra mayúscula; terminales = minúsculas o dígitos. Línea opcional `L = A ∪ B` (si falta, L = la primera incógnita definida). Los coeficientes pueden ser expresiones regulares con paréntesis: `B = (1 ∪ 11*0)B ∪ 11*1A`. Se normaliza a términos `r X` desarrollando la concatenación sobre la unión.
Errores con número de línea: incógnita sin definir, definida dos veces, incógnita dentro de una clausura (`(0A)*`), incógnita que no va al final del término (`A = A0 ∪ 1`: "lineal por izquierda: no soportada"), símbolo inválido, objetivo `L` desconocido.

## Entrada 2: armar el AEF
Se arma en el editor gráfico de autómatas finitos (el de AEFND → AEFD). Sin transiciones λ (error: "pasalo primero a AEFND con el simulador AEF-λ → AEFND"). Se muestra el sistema de Prop. 2: términos de cada ecuación en orden de estado destino; los símbolos de varias transiciones entre los mismos estados se agrupan (`(0 ∪ 1)B`), en orden de carácter; la constante λ va al final si el estado es final. Se resuelve igual y L = ∪ E(q) de los iniciales.

## Presentación
1. Entrada (texto o AEF + diagrama), el sistema numerado y `L = …`.
2. Paso "Reglas previas" (trampa e inaccesibles) con "No se aplica" cuando no hay cambios.
3. Resolución: una línea por paso con las etiquetas del apunte ("Regla de Arden en (3)", "Reemplazamos C en (2)", "prop.distrib.", "Sustitución hacia atrás"), numeradas y revelables paso a paso (Siguiente / Anterior / Mostrar todo).
4. Resultado `L = …` con botón copiar. En modo AEF, opcional: "Comprobar" (la expresión y el AEF aceptan lo mismo en todos los strings de longitud ≤ 6).
5. Opcional: grafo del sistema tras cada eliminación (aristas rotuladas con expresiones regulares), como las figuras del apunte.

## Ejemplos dorados
### Ej. 1 — apunte Ej. 15 (AEF de 3 estados)
AEF: `A,1->A; A,0->B; B,1->B; B,1->C; C,1->A; C,0->B; C,1->C` · I={A} · F={A}.
Sistema: `(1) A = 1A ∪ 0B ∪ λ · (2) B = 1B ∪ 1C · (3) C = 1A ∪ 0B ∪ 1C` · L = A.
**Orden inverso (C, B, A)** — líneas esperadas:
```
Regla de Arden en (3): C = 1C ∪ (1A ∪ 0B)
C = 1*(1A ∪ 0B)
Reemplazamos C en (2): B = 1B ∪ 11*(1A ∪ 0B)
prop.distrib.: B = 1B ∪ 11*1A ∪ 11*0B
prop.distrib.: B = (1 ∪ 11*0)B ∪ 11*1A
Regla de Arden en (2): B = (1 ∪ 11*0)B ∪ 11*1A
B = (1 ∪ 11*0)*11*1A
Reemplazamos B en (1): A = 1A ∪ 0(1 ∪ 11*0)*11*1A ∪ λ
prop.distrib.: A = (1 ∪ 0(1 ∪ 11*0)*11*1)A ∪ λ
Regla de Arden en (1): A = (1 ∪ 0(1 ∪ 11*0)*11*1)A ∪ λ
A = (1 ∪ 0(1 ∪ 11*0)*11*1)*
L(M) = (1 ∪ 0(1 ∪ 11*0)*11*1)*
```
**Orden directo (B, C, A)**: `Regla de Arden en (2): B = 1B ∪ 1C` → `B = 1*1C` → `Reemplazamos B en (1): A = 1A ∪ 01*1C ∪ λ` → `Reemplazamos B en (3): C = 1A ∪ 01*1C ∪ 1C` → `prop.distrib.: C = (01*1 ∪ 1)C ∪ 1A` → `Regla de Arden en (3): C = (01*1 ∪ 1)C ∪ 1A` → `C = (01*1 ∪ 1)*1A` → `Reemplazamos C en (1): A = 1A ∪ 01*1(01*1 ∪ 1)*1A ∪ λ` → `prop.distrib.: A = (1 ∪ 01*1(01*1 ∪ 1)*1)A ∪ λ` → `Regla de Arden en (1)…` → `L(M) = (1 ∪ 01*1(01*1 ∪ 1)*1)*`.
(La resolución del apunte reemplaza B en (1) recién al final; el resultado es el mismo.)

### Ej. 2 — apunte Ej. 10 y 11 (AEF de 4 estados; L = 1(00)*1)
AEF: `A,1->B; B,0->C; B,1->D; C,0->B` · I={A} · F={D}.
Sistema: `(1) A = 1B · (2) B = 0C ∪ 1D · (3) C = 0B · (4) D = λ` · L = A. Orden inverso (D, C, B, A):
```
D no aparece en su lado derecho: D = λ
Reemplazamos D en (2): B = 0C ∪ 1
C no aparece en su lado derecho: C = 0B
Reemplazamos C en (2): B = 00B ∪ 1
Regla de Arden en (2): B = 00B ∪ 1
B = (00)*1
Reemplazamos B en (1): A = 1(00)*1
A no aparece en su lado derecho: A = 1(00)*1
L(M) = 1(00)*1
```

### Ej. 3 — apunte Ej. 12 (dos estados iniciales; L = A ∪ B)
Sistema: `(1) A = 1A ∪ 1C · (2) B = 0A ∪ 1B ∪ 1C ∪ λ · (3) C = 1B ∪ 0C ∪ λ` · L = A ∪ B · AEF: `A,1->A; A,1->C; B,0->A; B,1->B; B,1->C; C,1->B; C,0->C` · I={A,B} · F={B,C}. Orden inverso (C, B, A).
Pasos clave: `C = 0*(1B ∪ λ)` · `B = (1 ∪ 10*1)B ∪ 0A ∪ 10* ∪ λ` tras reemplazar y agrupar · `B = (1 ∪ 10*1)*(0A ∪ 10* ∪ λ)` · `A = (1 ∪ 10*1(1 ∪ 10*1)*0)*(10*1(1 ∪ 10*1)*10* ∪ 10*1(1 ∪ 10*1)* ∪ 10*)` (cerrada, tras Arden en A) · luego sustitución hacia atrás de B.
Resultado: `A = (1 ∪ 10*1(1 ∪ 10*1)*0)*10*1(1 ∪ 10*1)*10* ∪ (1 ∪ 10*1(1 ∪ 10*1)*0)*10*1(1 ∪ 10*1)* ∪ (1 ∪ 10*1(1 ∪ 10*1)*0)*10*`. B queda en el mismo estilo (más largo); L = A ∪ B. Verificar por equivalencia con el AEF (strings ≤ 6).

### Ej. 4 — reglas previas (trampa e inaccesible)
AEF: `A,0->B; B,1->A; B,0->C; C,0->C; C,1->C; D,0->A` · I={A} · F={A}.
Sistema: `(1) A = 0B ∪ λ · (2) B = 1A ∪ 0C · (3) C = 0C ∪ 1C · (4) D = 0A` · L = A.
Reglas previas: C es estado trampa de no aceptación (E(C) = ∅): se elimina (3) y el término `0C` de (2) → `B = 1A`; D es inaccesible desde A: se omite (4). Sistema reducido: `A = 0B ∪ λ; B = 1A`. Orden inverso (B, A): `B no aparece en su lado derecho: B = 1A` → `Reemplazamos B en (1): A = 01A ∪ λ` → `Regla de Arden en (1): A = 01A ∪ λ` → `A = (01)*` → `L(M) = (01)*`.

### Ej. 5 — ecuaciones escritas con coeficientes regulares
`A = (1 ∪ 11*0)A ∪ 11*1B` · `B = 0A ∪ λ` · L = A. Se normaliza sin cambios; orden inverso (B, A): `B no aparece…: B = 0A ∪ λ` → `Reemplazamos B en (1): A = (1 ∪ 11*0)A ∪ 11*1(0A ∪ λ)` → `prop.distrib.: A = (1 ∪ 11*0)A ∪ 11*10A ∪ 11*1` → `prop.distrib.: A = (1 ∪ 11*0 ∪ 11*10)A ∪ 11*1` → `Regla de Arden en (1): A = (1 ∪ 11*0 ∪ 11*10)A ∪ 11*1` → `A = (1 ∪ 11*0 ∪ 11*10)*11*1`.

### Errores (cada uno con su mensaje y línea)
`A = 0B` (B sin definir) · dos definiciones de A · `A = (0A)*` (incógnita en clausura) · `A = A0 ∪ 1` (lineal por izquierda: no soportada) · `L = Z` (objetivo desconocido) · AEF con transiciones λ.

## Casos borde
Sistema de una sola ecuación; incógnita que no aparece en L ni la alcanza (reglas previas); L = ∅ cuando la incógnita objetivo es trampa; λ en P (nota "P contiene λ: P*Q es la solución mínima"); varios objetivos; orden manual inválido (no es permutación); AEF sin estado inicial (error) o sin estados finales (L = ∅).

## Tests (etapa posterior, `prompts/tests.md`)
Los ejemplos 1 a 5 (líneas de la resolución y resultado), errores, y equivalencia de la expresión con el AEF o el sistema en todos los strings de longitud ≤ 6.
