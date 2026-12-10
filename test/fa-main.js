/**
 * Smoke test de integración de fa.html + fa-main.js.
 *
 * Carga el HTML real con jsdom, usa Cytoscape en modo headless y ejercita el
 * editor gráfico, el selector de ejemplos, las tres tablas, las notas, el
 * detalle y los dos diagramas SVG.
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const cytoscape = require("cytoscape");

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

const htmlPath = path.join(__dirname, "..", "fa.html");
const html = fs.readFileSync(htmlPath, "utf8");
const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
const document = dom.window.document;

let alertCalled = false;
dom.window.alert = function () {
  alertCalled = true;
};

function click(element) {
  element.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
}

function change(element) {
  element.dispatchEvent(new dom.window.Event("change", { bubbles: true }));
}

const FAMain = require("../js/automatas-finitos/fa-main.js");
const app = FAMain.initApp({
  document,
  cytoscapeLib: cytoscape,
  graphContainer: null,
});

const text = document.getElementById("fa-text");
const select = document.getElementById("fa-example");
const messages = document.getElementById("fa-messages");
const results = document.getElementById("fa-results");

// -------------------------------------------------------------------
section("Estado inicial: ejemplo 1");

check("El ejemplo 1 queda cargado en el editor", text.value.indexOf("I = {A, D}") !== -1);
check("El selector marca el ejemplo 1", select.value === "1");
check("Se muestran los resultados", results.hidden === false);
check(
  "Se muestra un mensaje de autómata válido",
  messages.querySelectorAll(".pda-msg-ok").length > 0,
  messages.textContent
);
check("No se llamó a alert()", alertCalled === false);

check(
  "Se dibuja el AEF-λ original",
  document.querySelectorAll("#fa-original-diagram svg.fa-automaton-svg").length === 1
);
check(
  "El diagrama original tiene 4 estados",
  document.querySelectorAll("#fa-original-diagram .fa-state").length === 4
);
check(
  "El diagrama original tiene aristas λ distinguidas",
  document.querySelectorAll("#fa-original-diagram .fa-edge-lambda").length > 0,
  String(document.querySelectorAll("#fa-original-diagram .fa-edge-lambda").length)
);
check(
  "El diagrama original marca 2 iniciales y 1 final",
  document.querySelectorAll("#fa-original-diagram .fa-state-initial").length === 2 &&
    document.querySelectorAll("#fa-original-diagram .fa-state-final").length === 1
);

check(
  "Hay una línea de clausura por estado",
  document.querySelectorAll("#fa-closures .fa-closure-item").length === 4
);
check(
  "La primera línea despliega λ[B]",
  document.getElementById("fa-closures").textContent.indexOf(
    "λ[A] = {A} U λ[B] = {A,B,C}"
  ) !== -1,
  document.getElementById("fa-closures").textContent
);
check(
  "La línea de D muestra el ordenado",
  document.getElementById("fa-closures").textContent.indexOf(
    "λ[D] = {D} U λ[B] = {D,B,C} = {B,C,D}"
  ) !== -1,
  document.getElementById("fa-closures").textContent
);

check(
  "Tabla 1 tiene una fila por estado",
  document.querySelectorAll("#fa-table1 tbody tr").length === 4
);
check(
  "Tabla 1 muestra las columnas 1, 0, λ, λ[] y F",
  document.getElementById("fa-table1").textContent.indexOf("1") !== -1 &&
    document.getElementById("fa-table1").textContent.indexOf("λ[]") !== -1 &&
    document.getElementById("fa-table1").textContent.indexOf("{A,B,C}") !== -1,
  document.getElementById("fa-table1").textContent
);
check(
  "Tabla 1 marca los finales con 1",
  document.querySelectorAll("#fa-table1 .fa-final-cell").length === 4 &&
    Array.from(document.querySelectorAll("#fa-table1 .fa-final-cell")).filter(
      (cell) => cell.textContent === "1"
    ).length === 3
);

check(
  "La nota de finales nuevos coincide con el doc",
  document.getElementById("fa-note-finals").textContent ===
    "A y D no son finales en el AEF-λ, pero su λ-clausura incluye un estado final (B), por eso son finales en el AEF resultante.",
  document.getElementById("fa-note-finals").textContent
);

check(
  "Tabla 2 tiene una fila por estado",
  document.querySelectorAll("#fa-table2 tbody tr").length === 4
);
check(
  "Tabla 2 rotula las filas λ[q]",
  document.getElementById("fa-table2").textContent.indexOf("λ[A]") !== -1 &&
    document.getElementById("fa-table2").textContent.indexOf("{A,B}") !== -1,
  document.getElementById("fa-table2").textContent
);
check(
  "Tabla 3 tiene una fila por estado",
  document.querySelectorAll("#fa-table3 tbody tr").length === 4
);
check(
  "Tabla 3 no usa llaves en las celdas",
  document.getElementById("fa-table3").textContent.indexOf("A,B,C") !== -1 &&
    document.getElementById("fa-table3").textContent.indexOf("{A,B,C}") === -1,
  document.getElementById("fa-table3").textContent
);

const details = document.querySelector("#fa-detail details");
check("El detalle es un desplegable", details !== null);
check("El detalle arranca cerrado", details && details.open === false);
check(
  "Hay una línea de detalle por (estado, símbolo)",
  document.querySelectorAll("#fa-detail .fa-detail-list li").length === 8,
  String(document.querySelectorAll("#fa-detail .fa-detail-list li").length)
);
check(
  "El detalle incluye la ecuación de A,1",
  document.getElementById("fa-detail").textContent.indexOf(
    "λ[P(λ[A],1)] = λ[P({A,B,C},1)] = λ[{A,B}] = {A,B,C}"
  ) !== -1,
  document.getElementById("fa-detail").textContent
);

check(
  "La nota de estados sin λ menciona λ[C]",
  document.getElementById("fa-note-lambda").textContent ===
    "Si un estado no tiene transiciones λ, su λ-clausura es el estado mismo: λ[C] = {C}.",
  document.getElementById("fa-note-lambda").textContent
);

check(
  "Se dibuja el AEFND resultante",
  document.querySelectorAll("#fa-nfa-diagram svg.fa-automaton-nfa").length === 1
);
check(
  "El AEFND tiene 4 estados y 3 finales",
  document.querySelectorAll("#fa-nfa-diagram .fa-state").length === 4 &&
    document.querySelectorAll("#fa-nfa-diagram .fa-state-final").length === 3
);
check(
  "El AEFND no tiene aristas λ",
  document.querySelectorAll("#fa-nfa-diagram .fa-edge-lambda").length === 0
);
check(
  "El pie muestra I' = I y F'",
  document.getElementById("fa-nfa-diagram").textContent.indexOf(
    "I' = I = {A,D} · F' = {A,B,D}"
  ) !== -1,
  document.getElementById("fa-nfa-diagram").textContent
);

check(
  "El resultado estructurado está disponible",
  app.getLastResult() !== null && app.getLastResult().Fp.join(",") === "A,B,D"
);

// -------------------------------------------------------------------
section("Editor gráfico: transición vacía = λ");

const lambdaEdgeId = app.editor.addTransition("C", "A", "");
check(
  "addTransition con símbolo vacío crea una transición λ",
  text.value.indexOf("C, λ -> A") !== -1,
  text.value
);
check(
  "La arista muestra el rótulo λ",
  app.editor.cy.getElementById(lambdaEdgeId).data("symbol") === "λ",
  app.editor.cy.getElementById(lambdaEdgeId).data("symbol")
);

app.editor.setTransitionSymbols(lambdaEdgeId, "");
check(
  "Cambiar los símbolos a vacío también deja λ",
  app.editor.cy.getElementById(lambdaEdgeId).data("symbol") === "λ"
);

const lambdaResult = app.solve();
check(
  "Resolver acepta la transición λ agregada desde el editor",
  lambdaResult !== null && lambdaResult.ok
);
check(
  "La λ-clausura del nuevo destino incluye el origen",
  lambdaResult.closureByState.C.indexOf("A") !== -1,
  JSON.stringify(lambdaResult && lambdaResult.closureByState.C)
);

// -------------------------------------------------------------------
section("Selector de ejemplos");

select.value = "3";
change(select);
check("Al elegir el ejemplo 3 se resuelve", results.hidden === false);
check(
  "El editor contiene el ejemplo 3",
  text.value.indexOf("B, 2 -> B") !== -1,
  text.value
);
check(
  "Tabla 3 del ejemplo 3 tiene 3 filas",
  document.querySelectorAll("#fa-table3 tbody tr").length === 3
);
check(
  "La nota de finales nuevos menciona A y B",
  document.getElementById("fa-note-finals").textContent.indexOf(
    "A y B no son finales"
  ) !== -1,
  document.getElementById("fa-note-finals").textContent
);
check(
  "El detalle del ejemplo 3 muestra el caso vacío",
  document.getElementById("fa-detail").textContent.indexOf(
    "λ[P(λ[B],1)] = λ[P({B,C},1)] = λ[] = {}"
  ) !== -1,
  document.getElementById("fa-detail").textContent
);
check(
  "El AEFND del ejemplo 3 es distinto del original",
  app.getLastResult().Fp.join(",") === "A,B,C"
);

select.value = "4";
change(select);
check("Al elegir el ejemplo 4 se resuelve", results.hidden === false);
check(
  "El AEFND del ejemplo 4 tiene 5 estados",
  document.querySelectorAll("#fa-nfa-diagram .fa-state").length === 5
);
check(
  "F' del ejemplo 4 = {A,B,C,E}",
  app.getLastResult().Fp.join(",") === "A,B,C,E"
);
check(
  "Tabla 1 ordena las columnas a, b",
  (function () {
    const headers = Array.from(
      document.querySelectorAll("#fa-table1 thead th")
    ).map((th) => th.textContent);
    return headers.join("|") === "q|a|b|λ|λ[]|F";
  })(),
  Array.from(document.querySelectorAll("#fa-table1 thead th"))
    .map((th) => th.textContent)
    .join("|")
);

// -------------------------------------------------------------------
section("Errores en el panel, con número de línea");

app.setSource(
  ["A, 0 -> B", "A, ab -> C", "I = {A}", "F = {B}"].join("\n")
);

check("Un símbolo inválido no deja resultados viejos", results.hidden === true);
check(
  "El panel muestra un error",
  messages.querySelectorAll(".pda-msg-error").length > 0,
  messages.textContent
);
check(
  "El error indica la línea 2",
  messages.textContent.indexOf("Línea 2:") !== -1,
  messages.textContent
);
check("No se llamó a alert() con la entrada inválida", alertCalled === false);
check(
  "El último resultado queda vacío",
  app.getLastResult() === null
);

app.setSource(["A, 0 -> B", "Algo", "I = {A}", "F = {B}"].join("\n"));
check(
  "Una línea sin flecha también se informa con su línea",
  messages.textContent.indexOf("Línea 2:") !== -1,
  messages.textContent
);
check("Tampoco se usó alert()", alertCalled === false);

// -------------------------------------------------------------------
section("Volver a un ejemplo válido");

select.value = "1";
change(select);
check("El ejemplo 1 se vuelve a resolver", results.hidden === false);
check(
  "Ya no quedan mensajes de error",
  messages.querySelectorAll(".pda-msg-error").length === 0,
  messages.textContent
);
check(
  "Se vuelve a dibujar el AEF-λ",
  document.querySelectorAll("#fa-original-diagram .fa-state").length === 4
);

// -------------------------------------------------------------------
section("Sin scripts ni estilos inline en la página");

check(
  "fa.html no tiene atributos style",
  html.indexOf(" style=") === -1
);
check(
  "fa.html no tiene <script> con código inline",
  /<script(?![^>]*\bsrc=)[^>]*>/i.test(html) === false
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
