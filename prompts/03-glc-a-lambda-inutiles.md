# Etapa 3 — GLC (A): producciones inútiles y λ
Leé AGENTS.md, `docs/glc-inutiles.md` y `docs/glc-lambda.md`. No leas otros docs.

## Archivos a crear
- `js/cfg-grammar.js` — parser genérico de GLC: parse(texto) → {N, T, P, sigma}; format(P). Mismo formato de entrada que el CYK (→/->, |, λ/lambda/ε, Σ/Sigma; mayúscula = no terminal). Sin validar FNC. Errores con línea. NO modificar `cyk-grammar.js`.
- `js/cfg-useless.js` y `js/cfg-lambda.js` — módulos puros; devuelven resultado + traza de pasos.
- `js/cfg-render.js`, `js/cfg-main.js`, `glc.html` (con pestañas; por ahora solo "Inútiles" y "λ"), `css/glc.css`.
- `test/cfg-grammar.js`, `test/cfg-useless.js`, `test/cfg-lambda.js`.
Además: habilitar la tarjeta GLC del menú.

## UI
Textarea + "Cargar ejemplo" + "Resolver" por pestaña; errores en un panel (sin `alert`).

**Pestaña inútiles**: tabla "Producción | T | Σ" con la etiqueta (T1, T2…, Σ1, Σ2… o "—"); las inútiles en gris. Al costado, los conjuntos de cada iteración: T1 = {…}, T2 = {…}… con N1, N2…; Σ1 = {…}, Σ2 = {…}… con M1, M2…. Al pie: producciones útiles, inútiles y gramática resultante (o mensaje "L(G) = ∅").

**Pestaña λ**: tabla ANUL1, ANUL2… con la justificación; tabla "producción original → producciones generadas" (λ tachadas con clase CSS); gramática final. Aviso si el resultado contiene producciones no generativas.

Botón opcional "Usar resultado como entrada" en cada pestaña.

## Tests
Los ejemplos dorados de ambos docs (el ejemplo 2 de inútiles va marcado "verificar transcripción") + casos borde de los docs + entrada inválida con línea.

## Aceptación
Todos los tests pasan; no se tocó APD ni CYK.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
