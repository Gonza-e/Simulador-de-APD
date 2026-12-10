const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const cytoscape = require("cytoscape");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }

// Carga el apd.html REAL (sin ejecutar sus <script> remotos: no hay
// red disponible acá para bajar CDNs, y de todas formas queremos
// ejercitar nuestro propio main.js directamente contra esa misma
// estructura de DOM, para detectar cualquier desalineación de ids).
const htmlPath = path.join(__dirname, "..", "apd.html");
const html = fs.readFileSync(htmlPath, "utf8");
const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
const document = dom.window.document;

// Node no tiene FileReader nativo (es una API de navegador); usamos la
// de jsdom para que main.js pueda referenciarla sin explotar si algún
// día se dispara ese código.
global.FileReader = dom.window.FileReader;
global.Blob = dom.window.Blob || global.Blob;
if (dom.window.URL && dom.window.URL.createObjectURL) {
  global.URL = dom.window.URL;
}

const PDAMain = require("../js/automatas-pila/main.js");

// Storage en memoria (no localStorage real) para no depender de nada externo.
function makeMemoryStorage() {
  const mem = {};
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null),
    setItem: (k, v) => { mem[k] = v; },
    _mem: mem,
  };
}

// -------------------------------------------------------------------
section("Arranque (boot): sin nada guardado, debe cargar el primer ejemplo");

const storage1 = makeMemoryStorage();
const app1 = PDAMain.initApp({
  document,
  cytoscapeLib: cytoscape,
  graphContainer: null, // headless: jsdom no soporta canvas 2D real
  storage: storage1,
});

const textArea = document.getElementById("program-text");
check("El textarea quedó con contenido tras el boot", textArea.value.trim().length > 0);
check("El primer ejemplo (Ldp) quedó cargado", textArea.value.includes("scan"));

const messagesBox = document.getElementById("program-messages");
check("Se muestra el mensaje 'Programa válido.'", messagesBox.textContent.includes("Programa válido"));

const model1 = app1.getCurrentModel();
check("getCurrentModel() devuelve un modelo válido", model1 !== null && model1.instructions.size > 0);

const exampleSelect = document.getElementById("example-select");
check("El <select> de ejemplos se pobló con opciones", exampleSelect.options.length === 3);

const exampleDesc = document.getElementById("example-description");
check("La descripción del ejemplo se muestra", exampleDesc.textContent.length > 0);

// -------------------------------------------------------------------
section("Sincronización texto -> grafo");

check("El grafo tiene estados cargados (headless)", app1.graphEditor.cy.nodes("[!isAnchor]").length > 0);
check(
  "El grafo tiene el mismo número de estados que el modelo de texto",
  app1.graphEditor.cy.nodes("[!isAnchor]").length === model1.instructions.size
);

// -------------------------------------------------------------------
section("Panel de testing — un string");

const singleInput = document.getElementById("single-input");
singleInput.value = "()"; // Ldp acepta "()"
const result1 = app1.runSingleTestUI();
check("runSingleTestUI devuelve un resultado (no null)", result1 !== null);
check("'()' es aceptado por el ejemplo Ldp cargado por defecto", result1.accepted === true);

const banner = document.getElementById("single-result-banner");
check("El banner de resultado muestra 'Aceptado'", banner.textContent.includes("Aceptado"));

const treeContainer = document.getElementById("single-tree-container");
check("Se generó un <svg> del árbol de configuraciones", treeContainer.querySelector("svg") !== null);

singleInput.value = "(]"; // Ldp rechaza esto
const result2 = app1.runSingleTestUI();
check("'(]' es rechazado", result2.accepted === false);
check("El banner ahora muestra 'Rechazado'", banner.textContent.includes("Rechazado"));

// -------------------------------------------------------------------
section("Panel de testing — batch");

const batchInput = document.getElementById("batch-input");
batchInput.value = "()\n(]\n[()]()\n((";
const batch = app1.runBatchTestUI();
check("El batch devuelve 4 resultados", batch.results.length === 4);
check("El batch cuenta bien aceptados (2: '()' y '[()]()')", batch.summary.accepted === 2);

const batchTable = document.getElementById("batch-table-container");
check("La tabla de batch se renderizó con 4 filas", batchTable.querySelectorAll("tbody tr").length === 4);

// Simular click en una fila y ver que se dibuja el árbol de esa fila.
const firstRow = batchTable.querySelector("tbody tr");
firstRow.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
const batchTreeContainer = document.getElementById("batch-tree-container");
check("Al clickear una fila del batch se dibuja su árbol", batchTreeContainer.querySelector("svg") !== null);

// -------------------------------------------------------------------
section("Tabs (un string / varios strings)");

const panelSingle = document.getElementById("panel-single");
const panelBatch = document.getElementById("panel-batch");
check("Al inicio, el panel de 'un string' está visible", !panelSingle.classList.contains("pda-hidden"));
check("Al inicio, el panel de batch está oculto", panelBatch.classList.contains("pda-hidden"));

document.getElementById("tab-btn-batch").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("Tras clickear la pestaña batch, el panel single se oculta", panelSingle.classList.contains("pda-hidden"));
check("Tras clickear la pestaña batch, el panel batch se muestra", !panelBatch.classList.contains("pda-hidden"));

// -------------------------------------------------------------------
section("Barra de herramientas del grafo — agregar estado vía modal");

document.getElementById("btn-add-state").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
const modalRoot = document.getElementById("modal-root");
check("Se abrió el modal de 'Nuevo estado'", modalRoot.querySelector(".pda-modal-overlay") !== null);

const idInput = modalRoot.querySelector('input[name="id"]');
const typeSelect = modalRoot.querySelector('select[name="type"]');
idInput.value = "99";
typeSelect.value = "scan";
const okBtn = Array.from(modalRoot.querySelectorAll("button")).find((b) => b.textContent === "Agregar");
okBtn.dispatchEvent(new dom.window.Event("click", { bubbles: true }));

check("El modal se cerró tras agregar", modalRoot.querySelector(".pda-modal-overlay") === null);
check("El estado '99' se agregó al grafo", app1.graphEditor.cy.getElementById("99").length === 1);
check("El estado '99' tiene tipo scan", app1.graphEditor.cy.getElementById("99").data("type") === "scan");
check(
  "El texto del programa se actualizó solo para incluir el estado 99",
  textArea.value.includes("99] scan")
);

// -------------------------------------------------------------------
section("Barra de herramientas — validación de errores en el modal (sin cerrar)");

document.getElementById("btn-add-state").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
const idInput2 = modalRoot.querySelector('input[name="id"]');
idInput2.value = "99"; // ya existe -> debe fallar
const okBtn2 = Array.from(modalRoot.querySelectorAll("button")).find((b) => b.textContent === "Agregar");
okBtn2.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check(
  "El modal NO se cierra si hay un error de validación",
  modalRoot.querySelector(".pda-modal-overlay") !== null
);
check(
  "Se muestra el mensaje de error dentro del modal",
  modalRoot.querySelector(".pda-modal-error").textContent.includes("Ya existe")
);
// Cancelar para limpiar el modal antes de seguir.
const cancelBtn = Array.from(modalRoot.querySelectorAll("button")).find((b) => b.textContent === "Cancelar");
cancelBtn.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("Al cancelar, el modal se cierra", modalRoot.querySelector(".pda-modal-overlay") === null);

// -------------------------------------------------------------------
section("Barra de herramientas — eliminar estado seleccionado");

app1.graphEditor.cy.getElementById("99").select();
document.getElementById("btn-delete-selected").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("El estado '99' ya no existe en el grafo", app1.graphEditor.cy.getElementById("99").length === 0);
check("El texto del programa ya no incluye el estado 99", !textArea.value.includes("99]"));

const toolbarMsg = document.getElementById("graph-toolbar-message");
check("Se mostró un mensaje de confirmación en la barra de herramientas", toolbarMsg.textContent.includes("eliminado"));

// -------------------------------------------------------------------
section("Doble click sobre una transición: modal para cambiar el símbolo (end-to-end)");

const modalRootForDbl = document.getElementById("modal-root");
const someEdge = app1.graphEditor.cy.edges("[!isAnchor]")[0];
const originalSymbol = someEdge.data("symbol");

someEdge.emit("dbltap");
check("Al doble click en una transición se abre el modal", modalRootForDbl.querySelector(".pda-modal-overlay") !== null);

const symbolInput = modalRootForDbl.querySelector('input[name="symbol"]');
check("El campo del modal viene precargado con el símbolo actual", symbolInput && symbolInput.value === originalSymbol);

symbolInput.value = "Z";
const saveBtn = Array.from(modalRootForDbl.querySelectorAll("button")).find((b) => b.textContent === "Guardar");
saveBtn.dispatchEvent(new dom.window.Event("click", { bubbles: true }));

check("El modal se cerró tras guardar", modalRootForDbl.querySelector(".pda-modal-overlay") === null);
check("El símbolo de la transición cambió a 'Z'", someEdge.data("symbol") === "Z");
check("El texto del programa refleja el símbolo nuevo", textArea.value.includes("(Z,"));

// -------------------------------------------------------------------
// -------------------------------------------------------------------
// -------------------------------------------------------------------
section("Estado vacío escrito a mano en el editor de texto (end-to-end)");

textArea.value = `1] scan (a,2) (b,7)\n2] write (a,1)\n7] scan\nI = {1}\nF = {7}`;
app1.parseAndSync(textArea.value);
check("No hay errores con un estado vacío ('7] scan')", messagesBox.querySelector(".pda-msg-error") === null);
check("Sí se muestra la advertencia sobre el estado sin transiciones", messagesBox.querySelector(".pda-msg-warning") !== null);
check("El grafo cargó el estado '7' (sin transiciones propias)", app1.graphEditor.cy.getElementById("7").length === 1);

singleInput.value = "b";
const emptyStateResult = app1.runSingleTestUI();
check("El string 'b' se acepta (llega al estado vacío '7', que es final, con pila vacía)", emptyStateResult.accepted === true);

// -------------------------------------------------------------------
section("Botón 'Auto-ordenar' no revienta al clickearlo (usa runAutoLayout, no cy.layout directo)");

let autoLayoutThrew = false;
try {
  document.getElementById("btn-auto-layout").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
} catch (e) {
  autoLayoutThrew = true;
}
check("Clickear 'Auto-ordenar' no lanza ninguna excepción", !autoLayoutThrew);

// -------------------------------------------------------------------
section("Botón '+ Transición' (modo conectar) y 'Restablecer curva'");

const connectBtn = document.getElementById("btn-connect-mode");
check("El botón de modo conectar existe en la página", connectBtn !== null);
check("Al arrancar, el modo conectar no está activo (sin clase toggled)", !connectBtn.classList.contains("pda-btn-toggled"));

connectBtn.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("Tras un click, el botón queda marcado como activo", connectBtn.classList.contains("pda-btn-toggled"));
check(
  "Se muestra el mensaje de modo conectar activado",
  toolbarMsg.textContent.includes("Modo conectar activado")
);

connectBtn.dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("Un segundo click desactiva el modo conectar", !connectBtn.classList.contains("pda-btn-toggled"));

document.getElementById("btn-reset-curve").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check(
  "Sin ninguna transición seleccionada, avisa que hay que seleccionar una primero",
  toolbarMsg.textContent.includes("Seleccioná primero una transición")
);



exampleSelect.value = "mmi";
document.getElementById("btn-load-example").dispatchEvent(new dom.window.Event("click", { bubbles: true }));
check("Tras cambiar de ejemplo, el texto cambia (contiene el patrón de Mmi)", textArea.value.includes("write (a,1) (a,4)"));
check("El modelo actual ahora corresponde a Mmi (6 estados)", app1.getCurrentModel().instructions.size === 6);

// -------------------------------------------------------------------
section("Persistencia: reabrir la app reutiliza lo guardado en storage");

(async () => {
  // persistProgramText está debounced (400ms) con un setTimeout real;
  // hay que esperar ese lapso antes de chequear que se haya grabado.
  await new Promise((resolve) => setTimeout(resolve, 600));
  check("El storage tiene algo grabado tras interactuar", storage1.getItem("pda-app-program-v1") !== null);
  check(
    "Lo guardado corresponde al último ejemplo cargado (Mmi)",
    storage1.getItem("pda-app-program-v1").includes("write (a,1) (a,4)")
  );

  // Reabrir "la app" (nueva instancia) reutilizando el mismo storage:
  // debe arrancar directamente con lo guardado, no con el primer ejemplo.
  const dom2 = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
  const document2 = dom2.window.document;
  const app2 = PDAMain.initApp({
    document: document2,
    cytoscapeLib: cytoscape,
    graphContainer: null,
    storage: storage1, // mismo storage que ya tiene algo grabado
  });
  check(
    "La segunda instancia arranca con el contenido persistido (Mmi), no con el ejemplo por defecto",
    document2.getElementById("program-text").value.includes("write (a,1) (a,4)")
  );

  // -----------------------------------------------------------------
  section("Programa con errores: no debe romper la UI ni dejar correr tests");

  textArea.value = "esto no es un programa válido]]] (((";
  textArea.dispatchEvent(new dom.window.Event("input", { bubbles: true }));
  // El parseo real está debounced (350ms); llamamos directo a parseAndSync
  // para no depender de temporizadores en el test.
  app1.parseAndSync(textArea.value);
  check("Se muestran errores en el panel de mensajes", messagesBox.querySelector(".pda-msg-error") !== null);
  check("getCurrentModel() vuelve a null cuando el programa tiene errores", app1.getCurrentModel() === null);

  singleInput.value = "algo";
  const resultWithBrokenProgram = app1.runSingleTestUI();
  check("runSingleTestUI no revienta y devuelve null si el programa es inválido", resultWithBrokenProgram === null);
  check(
    "Se avisa que hay que corregir el programa antes de probar",
    toolbarMsg.textContent.includes("Corregí los errores")
  );

  console.log(`\n${passed} pasaron, ${failed} fallaron.`);
  process.exit(failed > 0 ? 1 : 0);
})();
