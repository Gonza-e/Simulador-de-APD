# Etapa 5 — AEF-λ → AEFND (método de 3 tablas)
Leé AGENTS.md y `docs/aef-lambda-aefnd.md` (define el formato EXACTO de las tablas, las líneas de λ-clausura, las notas y 4 ejemplos dorados). No leas otros docs.

## Archivos a crear
- `js/fa-model.js` — modelo compartido de autómata finito (Q, S, transiciones como mapa (estado,símbolo|λ)→conjunto de estados, I, F). Base de futuros módulos de autómatas finitos.
- `js/fa-parser.js` — parser del formato de texto del doc (errores con número de línea) + format().
- `js/fa-lambda.js` — módulo puro. Calcula λ-clausura por punto fijo (soporta ciclos), P' y F'. Devuelve el AEFND resultante y una traza como DATOS: líneas de clausura, Tabla 1, Tabla 2 (con el origen de cada elemento), Tabla 3, líneas del detalle celda a celda, y datos para las notas.
- `js/fa-render.js`, `js/fa-main.js`, `fa.html`, `css/fa.css` — UI.
- `test/fa-parser.js`, `test/fa-lambda.js`.
Además: tarjeta "Autómatas finitos" en el menú, una línea en el mapa de `AGENTS.md` (`fa.html + js/fa-*.js : autómatas finitos`) y actualizar el README.
Reusá el render de diagramas de la pestaña "No generativas" de `glc.html`: extraé solo lo necesario a un helper compartido sin cambiar el comportamiento de esa pestaña. Si es riesgoso, SVG con layout circular.

## UI (en este orden)
1. Textarea + selector de ejemplos (los 4 del doc) + "Resolver". Errores en un panel (sin `alert`).
2. Diagrama del AEF-λ original (inicial con flecha, finales con doble círculo, aristas λ distinguidas).
3. Líneas de λ-clausura, una por estado, con el formato del doc (`λ[A] = {A} U λ[B] = {A,B,C}`; ordenado si difiere; nota de ciclo λ).
4. **Tabla 1** (`q | símbolos | λ | λ[] | F`), nota dinámica de estados que pasan a ser finales.
5. **Tabla 2** (filas `λ[q]`, símbolos + `F`), con llaves y vacío en blanco.
6. **Tabla 3** (filas `q`, símbolos + `F`), sin llaves y vacío en blanco.
7. Desplegable "Detalle celda a celda" con las ecuaciones `λ[P(λ[q],s)] = λ[P({…},s)] = λ[…] = {…}`.
8. Nota dinámica de estados sin transiciones λ.
9. Diagrama del AEFND resultante (I' = I, F').
Respetar exactamente las convenciones de formato de conjuntos y celdas vacías del doc.

## Tests
- Los 4 ejemplos dorados: comparar Tabla 1, 2 y 3, clausuras y F' contra el doc.
- Ciclo de λ, sin λ, varios iniciales, entrada inválida con línea.
- Equivalencia: M y M' aceptan lo mismo en todos los strings de longitud ≤ 6 (los 4 ejemplos + un caso con ciclo λ). En el ejemplo 1 usar I={A,D}.

## Restricciones y aceptación
Vanilla JS, sin inline, módulos puros con trazas como datos, cambios mínimos; no tocar APD, CYK ni GLC salvo el helper de diagramas. Todos los tests pasan.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
