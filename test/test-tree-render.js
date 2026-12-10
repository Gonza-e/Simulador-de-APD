const { JSDOM } = require("jsdom");
const { parseProgram } = require("../js/automatas-pila/parser.js");
const { runSingleTest, runBatchTest } = require("../js/automatas-pila/test-runner.js");
const { renderTree, renderBatchTable } = require("../js/automatas-pila/tree-render.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }

const dom = new JSDOM("<!DOCTYPE html><body><div id='app'></div></body>");
const document = dom.window.document;

const mcm = parseProgram(`
  1] scan (a,2) (b,3) (c,4)
  2] write (a,1)
  3] write (b,1)
  4] scan (a,5) (b,6)
  5] read (a,4)
  6] read (b,4)
  I = {1}
  F = {4}
`);

// -------------------------------------------------------------------
section("renderTree — caso aceptado (determinístico, un solo camino)");

const container1 = document.createElement("div");
const rAbcba = runSingleTest(mcm, "abcba");
const { svg } = renderTree(document, container1, rAbcba);

check("Se creó un elemento <svg>", svg.tagName.toLowerCase() === "svg");
check("El contenedor tiene el svg como hijo", container1.contains(svg));

const nodeGroups = svg.querySelectorAll(".pda-tree-node");
check(
  `Cantidad de <g> de nodos coincide con totalNodes (${rAbcba.totalNodes})`,
  nodeGroups.length === rAbcba.totalNodes
);

const edgeLines = svg.querySelectorAll("line.pda-edge");
check(
  "Cantidad de líneas = totalNodes - 1 (un árbol con una sola raíz)",
  edgeLines.length === rAbcba.totalNodes - 1
);

const acceptedEdges = svg.querySelectorAll("line.pda-edge-accepted");
check(
  "Las aristas del camino de aceptación están resaltadas (accepted path length - 1)",
  acceptedEdges.length === rAbcba.acceptingPaths[0].length - 1
);

// El nodo aceptado debe tener stroke-width mayor (resaltado) y color verde de fondo.
const acceptedNodeId = rAbcba.acceptingNodeIds[0];
const acceptedGroup = svg.querySelector(`.pda-tree-node[data-node-id="${acceptedNodeId}"]`);
check("Existe el <g> del nodo aceptado", !!acceptedGroup);
const acceptedCircle = acceptedGroup.querySelector("circle");
check("El círculo del nodo aceptado es verde", acceptedCircle.getAttribute("fill") === "#16a34a");
check("El círculo del nodo aceptado tiene stroke-width 3 (resaltado)", acceptedCircle.getAttribute("stroke-width") === "3");

// El título (tooltip) debe tener el formato (q, φ, σ) correcto.
const acceptedTitle = acceptedGroup.querySelector("title");
check(
  "El tooltip del nodo aceptado muestra la configuración final correcta",
  acceptedTitle.textContent === "(4, abcba, λ)",
  acceptedTitle.textContent
);

// -------------------------------------------------------------------
section("renderTree — caso rechazado, y verificación de colores por status");

const container2 = document.createElement("div");
const rAbca = runSingleTest(mcm, "abca");
renderTree(document, container2, rAbca);

const rejectedNodes = container2.querySelectorAll(".pda-tree-node");
let anyRejectedRed = false;
rejectedNodes.forEach((g) => {
  const circle = g.querySelector("circle");
  if (circle.getAttribute("fill") === "#f3a0a0") anyRejectedRed = true;
});
check("Al menos un nodo rechazado está pintado en rojo tenue", anyRejectedRed);

const acceptedInRejectedRun = container2.querySelectorAll("line.pda-edge-accepted");
check("No hay ninguna arista 'aceptada' resaltada cuando el string se rechaza", acceptedInRejectedRun.length === 0);

// -------------------------------------------------------------------
section("renderTree — re-renderizado limpia el contenedor (no acumula SVGs)");

const container3 = document.createElement("div");
renderTree(document, container3, rAbcba);
renderTree(document, container3, rAbca);
check("Sólo queda un <svg> tras renderizar dos veces sobre el mismo contenedor", container3.querySelectorAll("svg").length === 1);

// -------------------------------------------------------------------
section("renderTree — click en un nodo dispara el callback con la configuración correcta");

let clickedConfig = null;
let clickedNode = null;
const container4 = document.createElement("div");
renderTree(document, container4, rAbcba, {
  onNodeClick: (node, configStr) => {
    clickedNode = node;
    clickedConfig = configStr;
  },
});
const rootGroup = container4.querySelector(".pda-tree-node"); // el primero es la raíz
const clickEvent = new dom.window.Event("click", { bubbles: true });
rootGroup.dispatchEvent(clickEvent);
check("El callback de click se ejecutó", clickedConfig !== null);
check("El nodo clickeado es la raíz (estado 1)", clickedNode && clickedNode.state === "1");
check("La configuración recibida es (1, λ, λ)", clickedConfig === "(1, λ, λ)");

// -------------------------------------------------------------------
section("renderBatchTable");

const batch = runBatchTest(mcm, ["abcba", "abca", "c", ""]);
const container5 = document.createElement("div");
const { table } = renderBatchTable(document, container5, batch);

const rows = table.querySelectorAll("tbody tr");
check("La tabla tiene una fila por cada string del batch", rows.length === batch.results.length);

const acceptedRows = table.querySelectorAll("tr.pda-row-accepted");
const rejectedRows = table.querySelectorAll("tr.pda-row-rejected");
check("Filas aceptadas coinciden con el summary", acceptedRows.length === batch.summary.accepted);
check("Filas rechazadas coinciden con el summary", rejectedRows.length === batch.summary.rejected);

// La fila de la cadena vacía debe mostrar "λ (cadena vacía)" y no quedar en blanco.
const emptyRow = Array.from(rows).find((tr) => tr.dataset.input === "");
check("La fila de la cadena vacía existe", !!emptyRow);
check(
  "La fila de la cadena vacía muestra el texto 'λ (cadena vacía)' en vez de quedar vacía",
  emptyRow.querySelector("td").textContent === "λ (cadena vacía)"
);

const summaryText = container5.querySelector(".pda-batch-summary").textContent;
check(
  "El resumen textual incluye el conteo total y de aceptados",
  summaryText.includes("4 strings") && summaryText.includes("2 aceptados"),
  summaryText
);

// -------------------------------------------------------------------
section("renderBatchTable — click en fila dispara callback con el resultado correcto");

let clickedRowResult = null;
const container6 = document.createElement("div");
renderBatchTable(document, container6, batch, {
  onRowClick: (r) => (clickedRowResult = r),
});
const secondRow = container6.querySelectorAll("tbody tr")[1]; // "abca"
secondRow.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("El callback de fila se disparó", clickedRowResult !== null);
check("El resultado recibido corresponde a 'abca'", clickedRowResult && clickedRowResult.input === "abca");
check("Ese resultado está marcado como rechazado", clickedRowResult && clickedRowResult.accepted === false);

// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
