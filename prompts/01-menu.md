# Etapa 1 — Menú inicial
Leé AGENTS.md. Hoy `index.html` es el simulador de APD.

## Tarea
1. Mover `index.html` → `apd.html`. Único cambio de contenido: link "← Volver al menú".
2. Crear un nuevo `index.html` que sea un menú con tres tarjetas: "Simulador de APD" (→ apd.html), "Simulador CYK" (→ cyk.html) y "Transformaciones de GLC" (→ glc.html). Estilos en `css/menu.css`. Las tarjetas de módulos que todavía no existen muestran "Próximamente" y no enlazan (se habilitan en cada etapa).
3. Actualizar el smoke test de integración para que cargue `apd.html`, y actualizar el README (estructura de archivos).

## Restricciones
Vanilla JS, sin inline, sin tocar la lógica del APD, cambios mínimos.

## Aceptación
Los tests existentes pasan; `index.html` abre el menú; el APD funciona desde `apd.html`.

Antes de escribir código, listá los archivos a crear/modificar y esperá mi OK.
