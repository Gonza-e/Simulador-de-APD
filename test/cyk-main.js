/**
 * Smoke test de integración de cyk.html + cyk-main.js.
 * Carga el HTML real con jsdom (sin ejecutar los scripts remotos) y
 * ejercita la misma estructura de DOM que usa la página en el navegador.
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

let passed = 0;
let failed = 0;
function check(name, condition, extra) {
  if (condition) {
    passed++;
    console.log(`  OK  ${name}`);
  } else {
    failed++;
    console.log(`FALLA  ${name}`);
    if (extra) console.log("       " + extra);
  }
}
function section(title) {
  console.log("\n=== " + title + " ===");
}
function click(element) {
  element.dispatchEvent(new element.ownerDocument.defaultView.Event("click", { bubbles: true }));
}

const htmlPath = path.join(__dirname, "..", "cyk.html");
const html = fs.readFileSync(htmlPath, "utf8");
const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
const document = dom.window.document;

let alertCalled = false;
dom.window.alert = function () {
  alertCalled = true;
};

const CYKMain = require("../js/algoritmo-cyk/cyk-main.js");
const app = CYKMain.initApp({ document });

// -------------------------------------------------------------------
section("Ejemplo precargado");

const grammarEl = document.getElementById("cyk-grammar");
const inputEl = document.getElementById("cyk-input");
const verdictEl = document.getElementById("cyk-verdict");
const tableContainer = document.getElementById("cyk-table-container");
const detailEl = document.getElementById("cyk-cell-detail");
const messagesEl = document.getElementById("cyk-messages");

check(
  "La gramática de paréntesis quedó precargada",
  grammarEl.value.indexOf("Σ → S") !== -1 &&
    grammarEl.value.indexOf("S → SS | XY | XZ") !== -1
);
check("El string precargado es (())()", inputEl.value === "(())()");
check("El veredicto muestra ω ∈ L(G)", verdictEl.textContent.indexOf("ω ∈ L(G)") !== -1);
check("El resultado interno es aceptado", app.getLastResult().accepted === true);

const table = tableContainer.querySelector("table.cyk-table");
check("Se renderizó la tabla CYK", table !== null);
check("La tabla tiene 6 filas de datos", table.querySelectorAll("tbody tr").length === 6);
check(
  "La tabla tiene 6 columnas de longitud más i y ω",
  table.querySelectorAll("thead th").length === 8
);

const targetCell = tableContainer.querySelector('td[data-i="1"][data-j="6"]');
check("Existe la celda t[1][6]", targetCell !== null);
check("La celda t[1][6] muestra {S}", targetCell.textContent === "{S}");
check(
  "La celda t[1][6] está resaltada como aceptada",
  targetCell.classList.contains("cyk-target") &&
    targetCell.classList.contains("cyk-target-accepted")
);

check(
  "Las celdas fuera del triángulo no son celdas activas",
  tableContainer.querySelector('td[data-i="1"][data-j="7"]') === null &&
    tableContainer.querySelectorAll("td.cyk-cell-void").length > 0
);

// -------------------------------------------------------------------
section("Detalle al hacer clic en una celda");

const cell14 = tableContainer.querySelector('td[data-i="1"][data-j="4"]');
click(cell14);
check(
  "El detalle muestra la celda t[1][4] y el substring (())",
  detailEl.textContent.indexOf("t[1][4]") !== -1 &&
    detailEl.textContent.indexOf("(())") !== -1,
  detailEl.textContent
);
check(
  "El detalle muestra la división k = 1 con (X, Y)",
  detailEl.textContent.indexOf("k = 1") !== -1 &&
    detailEl.textContent.indexOf("X") !== -1 &&
    detailEl.textContent.indexOf("Y") !== -1,
  detailEl.textContent
);
check("La celda clickeada queda seleccionada", cell14.classList.contains("cyk-cell-selected"));

const cell12 = tableContainer.querySelector('td[data-i="1"][data-j="2"]');
click(cell12);
check(
  "Una celda vacía muestra ∅ y avisa que no hay derivación",
  cell12.textContent === "∅" &&
    detailEl.textContent.indexOf("Ningún no terminal") !== -1,
  detailEl.textContent
);

const cell11 = tableContainer.querySelector('td[data-i="1"][data-j="1"]');
click(cell11);
check(
  "El caso base muestra la producción X → (",
  detailEl.textContent.indexOf("X") !== -1 &&
    detailEl.textContent.indexOf("→ (") !== -1,
  detailEl.textContent
);

// -------------------------------------------------------------------
section("Rechazo");

inputEl.value = "(()";
click(document.getElementById("cyk-solve"));
check("El veredicto muestra ω ∉ L(G)", verdictEl.textContent.indexOf("ω ∉ L(G)") !== -1);
check("El resultado interno es rechazado", app.getLastResult().accepted === false);
const rejectedTarget = tableContainer.querySelector('td[data-i="1"][data-j="3"]');
check(
  "La celda decisiva t[1][3] se marca como rechazada",
  rejectedTarget.classList.contains("cyk-target-rejected")
);

// -------------------------------------------------------------------
section("Errores de gramática en el panel (sin alert)");

grammarEl.value = "Σ → S\nS → AB C";
click(document.getElementById("cyk-solve"));
check("No se llamó a alert()", alertCalled === false);
check(
  "Se muestra un error en el panel de mensajes",
  messagesEl.querySelector(".pda-msg-error") !== null
);
check(
  "El error indica la línea 2 y menciona FNC",
  messagesEl.textContent.indexOf("Línea 2") !== -1 &&
    messagesEl.textContent.indexOf("FNC") !== -1,
  messagesEl.textContent
);
check("No queda una tabla vieja al fallar la gramática", tableContainer.querySelector("table") === null);
check("No queda un veredicto viejo al fallar la gramática", verdictEl.textContent === "");

// -------------------------------------------------------------------
section("Botón Cargar ejemplo");

click(document.getElementById("cyk-load-example"));
check("El botón restaura la gramática de ejemplo", grammarEl.value.indexOf("S → SS | XY | XZ") !== -1);
check("El botón restaura ω = (())()", inputEl.value === "(())()");
check("El ejemplo vuelve a aceptarse", verdictEl.textContent.indexOf("ω ∈ L(G)") !== -1);

// -------------------------------------------------------------------
section("Cadena vacía (n = 0)");

grammarEl.value = "Σ → λ\nS → a";
inputEl.value = "";
click(document.getElementById("cyk-solve"));
check("Con Σ → λ, λ se acepta", verdictEl.textContent.indexOf("ω ∈ L(G)") !== -1);
check(
  "Se explica que no hay celdas para λ",
  tableContainer.textContent.indexOf("cadena vacía") !== -1,
  tableContainer.textContent
);

grammarEl.value = "Σ → S\nS → a";
inputEl.value = "";
click(document.getElementById("cyk-solve"));
check("Sin Σ → λ, λ se rechaza", verdictEl.textContent.indexOf("ω ∉ L(G)") !== -1);

// -------------------------------------------------------------------
section("Avisos de gramática no bloqueantes");

grammarEl.value = "Σ → S\nS → AB";
inputEl.value = "ab";
click(document.getElementById("cyk-solve"));
check("La gramática con no terminales sin producciones no bloquea", app.getLastResult() !== null);
check(
  "Se muestra un aviso por el no terminal sin producciones",
  messagesEl.querySelector(".pda-msg-warning") !== null
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
