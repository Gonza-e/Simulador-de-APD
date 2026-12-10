# Reducción de máquinas de estados finitos — referencia
Fuente: SSL2, Unidad III, II.1.5 (equivalencia de estados, k-equivalencia, algoritmo de particionado, construcción de la máquina reducida; Ej. 14) + la resolución manual de la cátedra.

## Tipos de máquina (los tres se reducen con el mismo algoritmo)
- **Máquina con salida asociada a transición (Mealy)**: Mt = (Q, S, R, f, g, q0). Cada transición lleva entrada y salida (`0/1`).
- **Máquina con salida asociada a estado (Moore)**: Ms = (Q, S, R, f, h, q0). Cada estado lleva su salida h(q).
- **Aceptor**: un AEF **determinístico** es una Moore con salida {0,1} (estado final = salida 1).
El apunte presenta el método con Mealy y aclara que es aplicable a Moore (Teorema de equivalencia de estados, 2b: `h(qa) = h(qb)`). Lo único que cambia entre tipos es el criterio de la partición inicial P1.
**Qué no se puede reducir directamente**: un aceptor **no determinístico** (AEFND o AEF-λ). Hay que pasarlo antes a AEFD con los simuladores AEF-λ → AEFND y AEFND → AEFD. (Si la cátedra pide convertir Moore ↔ Mealy antes de reducir, no es necesario para este método; el apunte solo lo usa para comparar máquinas de distinto tipo.)

## Precondiciones (error claro si no se cumplen)
- Un único estado inicial.
- Determinística y completa: para cada (estado, símbolo) exactamente una transición. Moore y Mealy incompletas → error listando los pares (q, s) que faltan (no se inventan salidas). Aceptor incompleto → **Paso 0: completar con estado trampa `∅`** (se muestra; "No se aplica" si ya es completo).
- Aceptor con varias transiciones para el mismo (estado, símbolo) o varios iniciales → error "es no determinístico: convertilo primero a AEFD".
- Alfabeto = símbolos de entrada que aparecen en las transiciones, en orden ascendente de carácter. Entradas y salidas: un carácter alfanumérico.

## Algoritmo de particionado (apunte 5.4)
Estados en el orden en que se definieron (el primero es el inicial).
- **P1** (1-equivalencia): dos estados van al mismo bloque si tienen la misma salida:
  - Mealy: misma salida para cada símbolo, g(q,s) = g(q',s) ∀s. Código del estado = salidas en orden de símbolos (ej. `10`).
  - Moore: misma h(q). Aceptor: mismo carácter final/no final.
- **Código de un estado en Pk** = números de los bloques de Pk a los que van sus sucesores, en orden de símbolos (ej. `21`).
- **P(k+1)**: dos estados quedan juntos si están en el mismo bloque de Pk **y** tienen el mismo código.
- **Parar** cuando P(k+1) = Pk (misma cantidad de bloques). Pf = Pk.
- **Numeración de bloques**: P1 por orden de aparición del primer estado de cada bloque (según el orden de los estados). En P(k+1), se recorren los bloques de Pk en orden y cada uno se parte en sub-bloques por orden de aparición de sus estados. Dentro de cada bloque los estados van en orden de definición.

## Construcción de la máquina reducida (apunte 5.5)
1. Cada bloque de Pf es un estado. **Nombres**: bloque unitario → conserva el nombre; bloque con varios estados → una letra nueva libre, tomada de `X, Y, Z, W, V, U, T…` en ese orden (si se acaban, `X1, X2…`).
2. **Nueva tabla (reemplazo)**: se copia la tabla original reemplazando cada estado (en la columna de nombres y en los sucesores) por el nombre de su bloque. Las filas de un mismo bloque quedan idénticas: se muestra la primera y las demás **tachadas** con la nota "son iguales, borro uno". Moore: la columna de salida también; aceptor: la columna F.
3. Estado inicial = bloque del inicial. Aceptor: finales = bloques de estados finales.
4. **Eliminar estados inaccesibles** (apunte: una reducida no es necesariamente conectada): se descartan los estados no alcanzables desde el inicial. "No se aplica" si todos son alcanzables.
5. Resultado: máquina **mínima** (reducida y conectada). Si ningún bloque tiene más de un estado: "La máquina ya está reducida".

## Presentación (como la resolución manual)
1. La máquina (el editor) y su **tabla original**: Mealy `q', r` en cada celda; Moore `q'` + columna Salida; aceptor `q'` + columna F (`1` si es final).
2. **Particiones** P1, P2, …: cada una como `{ {A,B,E,F} {C,D} }` con los bloques numerados; debajo de cada estado su código (el que sirve para formar la partición siguiente); P1 con la leyenda de salidas (`1 → salida 10`, `2 → salida 01`; Moore: `1 → salida 0`; aceptor: `no final` / `final`); última línea `P(k+1) = Pk`.
3. **Nueva tabla** (reemplazando los estados), con duplicadas tachadas y la nota "agrupo {C,D} = X".
4. Paso de inaccesibles ("No se aplica" o la lista descartada).
5. **Máquina reducida**: diagrama (solo lectura) y su tabla.
Opcional: "Comprobar equivalencia": original y reducida dan la misma respuesta (Mealy: salidas; Moore: salidas incluida la inicial; aceptor: aceptación) en todos los strings de longitud ≤ 6.

## Ejemplos dorados (formato de tabla: `estado: sím→destino/salida`)
### Ej. 1 — Mealy de la resolución manual (6 estados → 5)
```
A: 0→B/1  1→F/0     B: 0→C/1  1→E/0     C: 0→C/0  1→D/1
D: 0→C/0  1→D/1     E: 0→C/1  1→D/0     F: 0→B/1  1→E/0      inicial A
```
- P1 = { {A,B,E,F}=1  {C,D}=2 } (leyenda 1 → 10, 2 → 01); códigos: A 11, B 21, E 22, F 11; C 22, D 22.
- P2 = { {A,F}=1 {B}=2 {E}=3 {C,D}=4 }; códigos: A 21, F 23, B 43, E 44; C 44, D 44.
- P3 = { {A}=1 {F}=2 {B}=3 {E}=4 {C,D}=5 }; códigos: A 32, F 34, B 54, E 55; C 55, D 55.
- P4 = P3. Agrupo {C,D} = X.
Nueva tabla: `A: 0→B/1 1→F/0 · B: 0→X/1 1→E/0 · X(C): 0→X/0 1→X/1 · X(D): igual, tachada · E: 0→X/1 1→X/0 · F: 0→B/1 1→E/0`.
Reducida (5 estados, todos accesibles): `A: B/1, F/0 · B: X/1, E/0 · X: X/0, X/1 · E: X/1, X/0 · F: B/1, E/0`.

### Ej. 2 — Mealy del apunte, Ej. 14 (9 estados → 5, con inaccesibles)
```
A: 0→B/0 1→C/0   B: 0→C/1 1→D/1   C: 0→B/0 1→E/0   D: 0→C/1 1→B/1   E: 0→F/1 1→E/1
F: 0→G/0 1→C/0   G: 0→F/1 1→G/1   H: 0→J/1 1→B/0   J: 0→H/1 1→D/0      inicial A
```
- P1 = { {A,C,F} {B,D,E,G} {H,J} }
- P2 = { {A,F} {C} {B,D,E,G} {H,J} }
- P3 = { {A,F} {C} {B,D} {E,G} {H,J} }
- P4 = { {A} {F} {C} {B,D} {E,G} {H,J} } · P5 = P4.
Códigos (bloques de la partición del paso, en orden de símbolos): en P1: A 21, B 12, C 22, D 12, E 12, F 21, G 12, H 32, J 32 · en P2: A 32, B 23, C 33, D 23, E 13, F 32, G 13, H 43, J 43 · en P3: A 32, B 23, C 34, D 23, E 14, F 42, G 14, H 53, J 53 · en P4: A 43, B 34, C 45, D 34, E 25, F 53, G 25, H 64, J 64.
Nombres: {B,D} = X, {E,G} = Y, {H,J} = Z; A, F y C conservan su nombre.
Tabla reducida: `A: X/0, C/0 · F: Y/0, C/0 · C: X/0, Y/0 · X: C/1, X/1 · Y: F/1, Y/1 · Z: Z/1, X/0`.
Inaccesibles desde A: **Z**. Resultado (5 estados): A, F, C, X, Y. (El apunte la nombra U, V, W, X, Y, Z y deja Z sin eliminar.)

### Ej. 3 — Moore reducible (calculado a mano; 3 estados → 2)
```
A (salida 0): 0→B 1→C      B (salida 1): 0→A 1→B      C (salida 1): 0→A 1→C      inicial A
```
P1 = { {A}=1 {B,C}=2 } (leyenda 1 → 0, 2 → 1); códigos: A 22; B 12, C 12. P2 = P1 → Pf. {B,C} = X.
Reducida: `A (0): 0→X, 1→X · X (1): 0→A, 1→X`.

### Ej. 4 — Moore ya reducida (apunte, contador módulo 4)
`A (0): 0→D 1→B · B (1): 0→A 1→C · C (2): 0→B 1→D · D (3): 0→C 1→A`, inicial A.
P1 = { {A} {B} {C} {D} } = Pf; "La máquina ya está reducida".

### Ej. 5 — Aceptor (el AEFD de la subcadena 0110; 8 estados → 5)
```
A: 0→B 1→A    B: 0→B 1→C    C: 0→B 1→D    D: 0→E 1→A
E: 0→E 1→F    F: 0→E 1→G    G: 0→E 1→H    H: 0→E 1→H      inicial A, finales E, F, G, H
```
(E, F, G, H son los ABE, ACE, ADE, AE del apunte.)
- P1 = { {A,B,C,D}=1 {E,F,G,H}=2 } (leyenda 1 → no final, 2 → final); códigos: A 11, B 11, C 11, D 21; E, F, G, H 22.
- P2 = { {A,B,C}=1 {D}=2 {E,F,G,H}=3 }; códigos: A 11, B 11, C 12; D 31; E, F, G, H 33.
- P3 = { {A,B}=1 {C}=2 {D}=3 {E,F,G,H}=4 }; códigos: A 11, B 12; C 13; D 41; E, F, G, H 44.
- P4 = { {A}=1 {B}=2 {C}=3 {D}=4 {E,F,G,H}=5 }; códigos: A 21, B 23, C 24, D 51, E, F, G, H 55.
- P5 = P4. Pf tiene 5 bloques.
Nombre: {E,F,G,H} = X. Reducida (5 estados): `A: 0→B 1→A · B: 0→B 1→C · C: 0→B 1→D · D: 0→X 1→A · X (final): 0→X 1→X`.

### Ej. 6 — Aceptor incompleto (completa con ∅)
`A,0->B; B,1->A` · inicial A · final B. Paso 0: se agrega `∅` (todas sus transiciones a ∅; las faltantes de A y B van a ∅). P1 = { {A,∅}=1 {B}=2 } (códigos: A 21, ∅ 11, B 11); P2 = { {A}=1 {∅}=2 {B}=3 }; P3 = P2. Resultado: 3 estados (A, B, ∅), ya reducida.

### Ej. 7 — Aceptor no determinístico (debe dar error)
`A,0->A; A,0->B` · inicial A · final B → "El aceptor es no determinístico: convertilo primero a AEFD".

## Casos borde
Sin estado inicial o varios iniciales; Moore/Mealy incompleta (lista de pares faltantes); máquina de un solo estado; alfabeto vacío (error: definí al menos una transición); estados con el mismo nombre (error); salida faltante (Moore: nodo sin salida; Mealy: transición sin salida); todos los estados equivalentes (un solo estado); estados inaccesibles que se fusionan con accesibles antes de eliminarse; tope de 100 estados con aviso.

## Tests (etapa posterior, `prompts/tests.md`)
Los ejemplos 1 a 7 (particiones, códigos, nombres, tabla de reemplazo, inaccesibles); errores; equivalencia opcional ≤ 6; invariante: las filas de un mismo bloque quedan idénticas en la tabla de reemplazo.
