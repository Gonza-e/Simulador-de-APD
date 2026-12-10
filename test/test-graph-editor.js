/**
 * Tests de PDAGraphEditor en modo headless (sin ventana/DOM real).
 * Cubre toda la API de edición programática: la interacción de mouse
 * (arrastrar para conectar) no se puede simular acá, pero termina
 * llamando exactamente a estos mismos métodos, así que la lógica de
 * negocio queda validada igual.
 */
const cytoscape = require("cytoscape");
const PDAGraphEditor = require("../js/automatas-pila/graph-editor.js");
const PDAGraphModel = require("../js/automatas-pila/graph-model.js");
const { parseProgram, serializeProgram } = require("../js/automatas-pila/parser.js");
const { simulate } = require("../js/automatas-pila/simulator.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) {
    passed++;
    console.log(`  OK  ${name}`);
  } else {
    failed++;
    console.log(`FALLA  ${name}`);
    if (extra) console.log("       " + extra);
  }
}
function section(t) {
  console.log("\n=== " + t + " ===");
}
function expectThrows(fn, msgPattern) {
  try {
    fn();
    return { threw: false };
  } catch (e) {
    return { threw: true, matches: msgPattern ? msgPattern.test(e.message) : true, message: e.message };
  }
}

// -------------------------------------------------------------------
section("Alta de estados y transiciones desde cero");

let editor = new PDAGraphEditor(null, { cytoscape });
let changeEvents = 0;
editor.on("change", () => changeEvents++);

editor.addState("1", { type: "scan" });
editor.addState("2", { type: "write" });
editor.addState("3", { type: "write" });
editor.addState("4", { type: "scan" });
editor.addState("5", { type: "read" });
editor.addState("6", { type: "read" });
check("Se agregaron 6 estados", editor.cy.nodes("[!isAnchor]").length === 6);
check("Se dispararon eventos 'change' por cada alta", changeEvents === 6);

editor.addTransition("1", "2", "a");
editor.addTransition("1", "3", "b");
editor.addTransition("2", "1", "a");
editor.addTransition("3", "1", "b");
editor.addTransition("1", "4", "c");
editor.addTransition("4", "5", "a");
editor.addTransition("4", "6", "b");
editor.addTransition("5", "4", "a");
editor.addTransition("6", "4", "b");
check("Se agregaron 9 transiciones", editor.cy.edges("[!isAnchor]").length === 9);

editor.toggleInitial("1");
editor.toggleFinal("4");
check("Estado 1 marcado inicial", editor.cy.getElementById("1").data("isInitial") === true);
check("Estado 4 marcado final", editor.cy.getElementById("4").data("isFinal") === true);
check("Se creó el nodo ancla para el estado inicial", editor.cy.getElementById("__anchor__1").length === 1);

// El triángulo debe SEGUIR al estado si éste se mueve después (drag,
// auto-ordenar, etc.), no quedarse flotando en su posición original.
// OJO: .position() devuelve una referencia MUTABLE al objeto interno
// de Cytoscape (no una copia) -- hay que copiar los valores a mano
// antes de mover nada, o "antes" y "después" terminan siendo el mismo
// objeto y la comparación no sirve para nada.
const anchorPosBefore = { ...editor.cy.getElementById("__anchor__1").position() };
const stateNode1 = editor.cy.getElementById("1");
const oldStatePos = { ...stateNode1.position() };
stateNode1.position({ x: oldStatePos.x + 300, y: oldStatePos.y - 150 }); // simula un arrastre
const anchorPosAfter = { ...editor.cy.getElementById("__anchor__1").position() };
check(
  "El triángulo se movió junto con el estado (no quedó en la posición vieja)",
  anchorPosAfter.x !== anchorPosBefore.x || anchorPosAfter.y !== anchorPosBefore.y
);
check(
  "El triángulo mantiene la misma distancia/offset relativo al estado tras moverse",
  Math.abs(anchorPosAfter.x - (stateNode1.position().x - PDAGraphEditor.INITIAL_ARROW_DISTANCE)) < 1e-6 &&
    Math.abs(anchorPosAfter.y - stateNode1.position().y) < 1e-6
);

// Si el estado NO es inicial, moverlo no debe crear ni tocar ningún ancla.
editor.addState("noInicial", { type: "scan" });
const before = editor.cy.nodes("[?isAnchor]").length;
editor.cy.getElementById("noInicial").position({ x: 999, y: 888 });
check(
  "Mover un estado que NO es inicial no crea ni afecta ningún triángulo",
  editor.cy.nodes("[?isAnchor]").length === before
);
editor.removeState("noInicial"); // limpieza: no debe quedar afectando los chequeos de warnings más abajo

// -------------------------------------------------------------------
section("runAutoLayout: el triángulo NUNCA participa del layout de fuerzas, se reposiciona a mano después");
// Antes, el layout ("cose") corría sobre TODOS los nodos, incluido el
// triángulo -- que al no tener ninguna arista propia, es un nodo
// "desconectado" para el algoritmo de fuerzas y termina en cualquier
// posición (literalmente el reporte de bug: "queda en cualquier
// lugar"). runAutoLayout excluye triángulos/handle del conjunto que
// recibe el layout, y los reposiciona a mano al terminar.
//
// OJO: 'cose' (el layout que usa la app en el navegador real) es un
// algoritmo de fuerzas que necesita el renderer real -- en Node
// headless, aunque no tire error, sencillamente NO mueve ningún nodo
// (se verificó explícitamente). Para poder probar el MECANISMO acá
// (exclusión del triángulo + reposicionamiento posterior) con
// movimiento real, estos tests fuerzan {name:'circle'} en vez de
// 'cose' -- 'circle' sí se calcula sin necesitar un renderer.

function buildRingGraph(editor, n, initialIds) {
  for (let i = 1; i <= n; i++) editor.addState("r" + i, { type: "scan", x: Math.random() * 600, y: Math.random() * 600 });
  for (let i = 1; i <= n; i++) editor.addTransition("r" + i, "r" + ((i % n) + 1), "a");
  initialIds.forEach((id) => editor.toggleInitial(id));
}

for (let trial = 0; trial < 8; trial++) {
  const editorLayout = new PDAGraphEditor(null, { cytoscape });
  const n = 8 + Math.floor(Math.random() * 6);
  buildRingGraph(editorLayout, n, ["r1", "r" + Math.max(2, Math.floor(n / 2))]);

  editorLayout.runAutoLayout({ name: "circle" });

  editorLayout.cy.nodes("[?isInitial]").forEach((state) => {
    const anchor = editorLayout.cy.getElementById(PDAGraphModel.anchorIdFor(state.id()));
    const dx = state.position().x - anchor.position().x;
    const dy = state.position().y - anchor.position().y;
    check(
      `runAutoLayout (ensayo ${trial}, n=${n}): triángulo de "${state.id()}" mantiene el offset exacto (36,0)`,
      Math.abs(dx - PDAGraphEditor.INITIAL_ARROW_DISTANCE) < 1e-6 && Math.abs(dy) < 1e-6,
      `dx=${dx} dy=${dy}`
    );
  });
}

// El layout debe seguir moviendo los estados REALES con normalidad
// (no romper el layout en sí, sólo excluir triángulos/handle de él).
// Se usa 'circle' explícitamente por lo explicado arriba: es el único
// que garantiza movimiento real y verificable en Node headless.
const editorMoved = new PDAGraphEditor(null, { cytoscape });
buildRingGraph(editorMoved, 10, ["r1"]);
const posiciones_antes = editorMoved.cy.nodes("[!isAnchor][!isHandle]").map((n) => ({ ...n.position() }));
editorMoved.runAutoLayout({ name: "circle" });
const posiciones_despues = editorMoved.cy.nodes("[!isAnchor][!isHandle]").map((n) => ({ ...n.position() }));
const algunoSeMovio = posiciones_antes.some((p, i) => p.x !== posiciones_despues[i].x || p.y !== posiciones_despues[i].y);
check("runAutoLayout sigue reubicando los estados reales normalmente", algunoSeMovio);

// Y, ya que estamos, confirmamos que el nodo-triángulo en sí NO
// participó del layout: si 'circle' lo hubiera incluido, quedaría en
// algún punto arbitrario de la circunferencia en vez de sobre la
// recta trazada desde su estado.
const anchorMoved = editorMoved.cy.getElementById(PDAGraphModel.anchorIdFor("r1"));
const stateMoved = editorMoved.cy.getElementById("r1");
check(
  "El triángulo terminó EXACTAMENTE sobre la recta esperada, no en algún punto de la circunferencia del layout",
  Math.abs(stateMoved.position().x - anchorMoved.position().x - PDAGraphEditor.INITIAL_ARROW_DISTANCE) < 1e-6 &&
    Math.abs(stateMoved.position().y - anchorMoved.position().y) < 1e-6
);

// El modelo exportado debe comportarse EXACTAMENTE como Mcm (pág. 65)
const exported = editor.exportModel();
check("exportModel: sin warnings", exported.warnings.length === 0, JSON.stringify(exported.warnings));

function runExported(str) {
  return simulate(exported, str.split("")).accepted;
}
check("El grafo armado a mano acepta 'abcba' (igual que Mcm)", runExported("abcba"));
check("El grafo armado a mano rechaza 'abca'", !runExported("abca"));
check("El grafo armado a mano acepta 'c'", runExported("c"));

// -------------------------------------------------------------------
section("loadModel a partir de texto + toProgramText (round-trip textual)");

const mmiText = `
1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = {1}
F = {4}
`;
const mmiModel = parseProgram(mmiText);
const editor2 = new PDAGraphEditor(null, { cytoscape });
editor2.loadModel(mmiModel);

check("loadModel: 6 estados cargados", editor2.cy.nodes("[!isAnchor]").length === 6);
// Mmi tiene 2+2+2+2+1+1 = 10 pares (símbolo,destino) en total.
check("loadModel: 10 transiciones cargadas", editor2.cy.edges("[!isAnchor]").length === 10);
check("loadModel: ancla creada para el único estado inicial", editor2.cy.nodes("[?isAnchor]").length === 1);

const text2 = editor2.toProgramText(serializeProgram);
const reparsed = parseProgram(text2);
check("toProgramText produce texto reparseable sin errores", reparsed.errors.length === 0, JSON.stringify(reparsed.errors));

["aa", "aabbaa", "aabbab", "abba", "ab"].forEach((str) => {
  const a = simulate(mmiModel, str.split("")).accepted;
  const b = simulate(reparsed, str.split("")).accepted;
  check(`Mmi vía grafo: "${str}" da igual resultado que el original (${a})`, a === b);
});

// -------------------------------------------------------------------
section("Múltiples estados iniciales y finales");

const editor3 = new PDAGraphEditor(null, { cytoscape });
editor3.addState("A", { type: "scan" });
editor3.addState("B", { type: "scan" });
editor3.addState("C", { type: "scan" });
editor3.addTransition("A", "C", "x");
editor3.addTransition("B", "C", "y");
editor3.toggleInitial("A");
editor3.toggleInitial("B");
editor3.toggleFinal("C");
editor3.toggleFinal("A"); // A es inicial Y final a la vez

const model3 = editor3.exportModel();
check("Dos estados iniciales exportados", model3.initialStates.size === 2);
check("Contiene A y B como iniciales", model3.initialStates.has("A") && model3.initialStates.has("B"));
check("C es final", model3.finalStates.has("C"));
check("A es final también", model3.finalStates.has("A"));
check("Dos anclas (una por cada inicial)", editor3.cy.nodes("[?isAnchor]").length === 2);

editor3.toggleInitial("A", false); // desmarcar explícitamente
check("Al desmarcar A como inicial, su ancla desaparece", editor3.cy.getElementById("__anchor__A").length === 0);
check("Queda una sola ancla (la de B)", editor3.cy.nodes("[?isAnchor]").length === 1);

// -------------------------------------------------------------------
section("removeState (cascada de aristas) y removeTransition");

const editor4 = new PDAGraphEditor(null, { cytoscape });
editor4.addState("p", { type: "write" });
editor4.addState("q", { type: "read" });
editor4.addState("r", { type: "read" });
const e1 = editor4.addTransition("p", "q", "x");
editor4.addTransition("p", "r", "y");
check("2 transiciones antes de borrar", editor4.cy.edges("[!isAnchor]").length === 2);

editor4.removeTransition(e1);
check("1 transición después de borrar una", editor4.cy.edges("[!isAnchor]").length === 1);

editor4.toggleInitial("p");
editor4.removeState("p");
check("Al borrar 'p', también desaparece su transición restante (cascada)", editor4.cy.edges("[!isAnchor]").length === 0);
check("Al borrar 'p' (que era inicial), su ancla también desaparece", editor4.cy.nodes("[?isAnchor]").length === 0);
check("Quedan 2 estados (q y r)", editor4.cy.nodes("[!isAnchor]").length === 2);

// -------------------------------------------------------------------
section("relabelState reconecta transiciones e íconos de inicial/final");

const editor5 = new PDAGraphEditor(null, { cytoscape });
editor5.addState("1", { type: "scan" });
editor5.addState("2", { type: "write" });
editor5.addTransition("1", "2", "a");
editor5.addTransition("2", "1", "a");
editor5.toggleInitial("1");
editor5.toggleFinal("2");

editor5.relabelState("1", "inicio");
check("El estado renombrado existe con el nuevo id", editor5.cy.getElementById("inicio").length === 1);
check("El estado viejo ya no existe", editor5.cy.getElementById("1").length === 0);
check("Sigue marcado como inicial tras renombrar", editor5.cy.getElementById("inicio").data("isInitial") === true);
check("Su ancla se recreó con el nuevo id", editor5.cy.getElementById("__anchor__inicio").length === 1);

const model5 = editor5.exportModel();
check("La transición 2->1 ahora apunta a 'inicio'", model5.instructions.get("2").transitions[0].to === "inicio");
check("La transición inicio->2 sigue existiendo", model5.instructions.get("inicio").transitions[0].to === "2");

// Nota: con esta combinación (1=scan, 2=write, sin ningún read) la pila
// nunca se vacía, así que NINGÚN string se acepta nunca; lo relevante acá
// no es "debería aceptar 'aa'" sino que el comportamiento sea IDÉNTICO
// al de un autómata equivalente construido directamente con el nuevo
// nombre de estado (es decir, que el renombre no rompa la simulación).
const referenceText = `
inicio] scan (a,2)
2] write (a,inicio)
I = {inicio}
F = {2}
`;
const referenceModel = parseProgram(referenceText);
check(
  "El simulador se comporta igual tras el renombre que un autómata equivalente escrito a mano",
  simulate(model5, ["a", "a"]).accepted === simulate(referenceModel, ["a", "a"]).accepted &&
    simulate(model5, ["a"]).accepted === simulate(referenceModel, ["a"]).accepted
);

// -------------------------------------------------------------------
section("Validaciones y manejo de errores");

const editor6 = new PDAGraphEditor(null, { cytoscape });
editor6.addState("1", { type: "scan" });
editor6.addState("2", { type: null }); // estado sin tipo todavía

let r = expectThrows(() => editor6.addState("1", { type: "scan" }));
check("addState rechaza id duplicado", r.threw && /Ya existe/.test(r.message));

r = expectThrows(() => editor6.addState("con espacio", { type: "scan" }));
check("addState rechaza ids con espacios", r.threw && /espacios/.test(r.message));

r = expectThrows(() => editor6.addState(""));
check("addState rechaza id vacío", r.threw && /vacío/.test(r.message));

r = expectThrows(() => editor6.addTransition("2", "1", "a"));
check("addTransition rechaza origen sin tipo asignado", r.threw && /tipo asignado/.test(r.message));

r = expectThrows(() => editor6.addTransition("1", "no-existe", "a"));
check("addTransition rechaza destino inexistente", r.threw && /destino/.test(r.message));

r = expectThrows(() => editor6.addTransition("1", "2", ""));
check("addTransition rechaza símbolo vacío", r.threw && /símbolo/.test(r.message));

r = expectThrows(() => editor6.removeState("no-existe"));
check("removeState rechaza estado inexistente", r.threw);

r = expectThrows(() => editor6.setStateType("1", "vuela"));
check("setStateType rechaza tipo inválido", r.threw && /inválido/.test(r.message));

// -------------------------------------------------------------------
section("Abanico de transiciones paralelas (cosmético, no debe romper el modelo)");

const editor7 = new PDAGraphEditor(null, { cytoscape });
editor7.addState("s", { type: "write" });
editor7.addState("t", { type: "read" });
editor7.addTransition("s", "t", "x");
editor7.addTransition("s", "t", "y");
editor7.addTransition("s", "t", "z");
const cpds = editor7.cy.edges("[!isAnchor]").map((e) => e.data("controlPointDistance"));
check("Las 3 aristas paralelas tienen offsets de curva distintos", new Set(cpds).size === 3, JSON.stringify(cpds));

editor7.addState("selfloop", { type: "write" });
editor7.addTransition("selfloop", "selfloop", "x");
editor7.addTransition("selfloop", "selfloop", "y");
const loopAngles = editor7.cy
  .edges("[!isAnchor]")
  .filter((e) => e.data("source") === e.data("target"))
  .map((e) => e.data("loopAngle"));
check("Los 2 auto-bucles tienen ángulos distintos", new Set(loopAngles).size === 2, JSON.stringify(loopAngles));

// -------------------------------------------------------------------
// -------------------------------------------------------------------
// -------------------------------------------------------------------
section("addState: posición según el viewport visible (no un punto fijo del mundo)");

const editorPos = new PDAGraphEditor(null, { cytoscape });

// Sin forzar "interactivo" (como en todos los tests anteriores, sin
// container real), debe conservar el comportamiento viejo: una
// posición dentro del área fija de siempre, sin relación al pan/zoom.
editorPos.cy.pan({ x: -5000, y: -3000 }); // "paneamos" muy lejos
editorPos.addState("lejos1", {});
const posLejos1 = editorPos.cy.getElementById("lejos1").position();
check(
  "Sin modo interactivo, ignora el pan y usa el área fija de siempre (compatibilidad)",
  posLejos1.x >= 0 && posLejos1.x <= 500 && posLejos1.y >= 0 && posLejos1.y <= 400
);

// Forzamos el modo "interactivo" (lo que pasaría con un container real
// en el navegador) para testear el cálculo de centrado en el viewport.
editorPos._interactive = true;
editorPos.cy.pan({ x: -500, y: -300 });
editorPos.cy.zoom(1);
const ext = editorPos.cy.extent();
const expectedCenterX = (ext.x1 + ext.x2) / 2;
const expectedCenterY = (ext.y1 + ext.y2) / 2;

editorPos.addState("centrado1", {});
const posCentrado = editorPos.cy.getElementById("centrado1").position();
check(
  "En modo interactivo, el estado nuevo aparece cerca del centro del viewport visible (con jitter chico)",
  Math.abs(posCentrado.x - expectedCenterX) <= 30 && Math.abs(posCentrado.y - expectedCenterY) <= 30,
  `esperado≈(${expectedCenterX},${expectedCenterY}) real=(${posCentrado.x},${posCentrado.y})`
);

// Pasando x/y explícitos, se respetan igual (no se ignoran por el
// centrado automático).
editorPos.addState("explicito1", { x: 12345, y: 6789 });
const posExplicito = editorPos.cy.getElementById("explicito1").position();
check(
  "Si se pasa x/y explícito, se respeta (no lo pisa el centrado automático)",
  posExplicito.x === 12345 && posExplicito.y === 6789
);

// Agregar varios estados seguidos no los apila exactamente uno sobre otro.
editorPos.addState("centrado2", {});
editorPos.addState("centrado3", {});
const p1 = editorPos.cy.getElementById("centrado1").position();
const p2 = editorPos.cy.getElementById("centrado2").position();
const p3 = editorPos.cy.getElementById("centrado3").position();
check(
  "Varios estados agregados seguidos no quedan exactamente apilados (jitter)",
  !(p1.x === p2.x && p1.y === p2.y) || !(p2.x === p3.x && p2.y === p3.y)
);

// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
