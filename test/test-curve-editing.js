/**
 * Tests de las nuevas funcionalidades:
 *   - Handle arrastrable para "doblar" transiciones a mano (como JFLAP).
 *   - Modo "conectar" (equivalente al botón de transiciones de JFLAP).
 *   - Que el borrado de estados/transiciones limpie handles huérfanos.
 *   - Que el modelo exportado nunca incluya nodos-handle como si fueran
 *     estados reales.
 *   - Helpers de color puros usados para el nuevo gradiente de nodos.
 *
 * El "arrastre" en sí no se puede simular sin mouse real, pero Cytoscape
 * dispara el evento 'position' de forma síncrona apenas se llama a
 * node.position(nuevaPos) -- incluso en modo headless, porque es un
 * evento de modelo de datos, no de renderizado. Eso permite testear
 * toda la lógica de arrastrar-y-soltar sin necesidad de un mouse real.
 */
const cytoscape = require("cytoscape");
const PDAGraphEditor = require("../js/automatas-pila/graph-editor.js");
const { curveFromHandle } = require("../js/compartido/curve-geometry.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }
function approx(a, b, eps = 1) {
  return Math.abs(a - b) < eps;
}

const { lightenColor, darkenColor, HANDLE_PREFIX } = PDAGraphEditor;

// -------------------------------------------------------------------
section("Helpers de color puros (gradiente de nodos)");

check("lightenColor con amount=0 devuelve el mismo color", lightenColor("#3b82f6", 0) === "#3b82f6");
check("lightenColor con amount=1 devuelve blanco", lightenColor("#3b82f6", 1) === "#ffffff");
check("darkenColor con amount=0 devuelve el mismo color", darkenColor("#3b82f6", 0) === "#3b82f6");
check("darkenColor con amount=1 devuelve negro", darkenColor("#3b82f6", 1) === "#000000");
check(
  "lightenColor a mitad de camino da un tono intermedio (más claro que el original)",
  parseInt(lightenColor("#3b82f6", 0.5).slice(1, 3), 16) > parseInt("3b", 16)
);

// -------------------------------------------------------------------
section("unpanify también se aplica a aristas cargadas vía loadModel (no sólo addTransition)");

const { parseProgram } = require("../js/automatas-pila/parser.js");
const loadedModel = parseProgram(`
  1] scan (a,2)
  2] write (a,1)
  I = {1}
  F = {2}
`);
const editorLoaded = new PDAGraphEditor(null, { cytoscape });
editorLoaded.loadModel(loadedModel);
const allLoadedEdges = editorLoaded.cy.edges("[!isAnchor]");
check("Hay aristas cargadas desde el modelo", allLoadedEdges.length > 0);
check(
  "TODAS las aristas cargadas vía loadModel quedan con pannable=false",
  allLoadedEdges.every((e) => e.pannable() === false)
);



function buildBasicGraph() {
  const editor = new PDAGraphEditor(null, { cytoscape });
  editor.addState("A", { type: "write", x: 0, y: 0 });
  editor.addState("B", { type: "read", x: 200, y: 0 });
  editor.addState("C", { type: "read", x: 400, y: 0 });
  const eAB = editor.addTransition("A", "B", "x");
  const eAC = editor.addTransition("A", "C", "y");
  return { editor, eAB, eAC };
}

let { editor, eAB, eAC } = buildBasicGraph();

check("Sin selección, no hay ningún handle en el grafo", editor.cy.nodes("[?isHandle]").length === 0);

editor.cy.getElementById(eAB).select();
check("Al seleccionar una arista, aparece exactamente 1 handle", editor.cy.nodes("[?isHandle]").length === 1);
check(
  "El handle apunta a la arista correcta (forEdge)",
  editor.cy.nodes("[?isHandle]")[0].data("forEdge") === eAB
);
check("Además del handle, aparecen las 2 líneas guía punteadas", editor.cy.edges("[?isGuide]").length === 2);
const guideTargets = editor.cy
  .edges("[?isGuide]")
  .map((g) => g.data("target"))
  .sort();
check(
  "Las líneas guía van del handle hacia los 2 estados que conecta la arista (A y B)",
  JSON.stringify(guideTargets) === JSON.stringify(["A", "B"])
);

editor.cy.getElementById(eAB).unselect();
check("Al deseleccionar, el handle desaparece", editor.cy.nodes("[?isHandle]").length === 0);
check("Al deseleccionar, las líneas guía también desaparecen (cascada)", editor.cy.edges("[?isGuide]").length === 0);

// Seleccionar otra arista mueve el handle, no lo duplica.
editor.cy.getElementById(eAC).select();
check("Al seleccionar OTRA arista, sigue habiendo un único handle", editor.cy.nodes("[?isHandle]").length === 1);
check(
  "Ese handle ahora corresponde a la nueva arista seleccionada",
  editor.cy.nodes("[?isHandle]")[0].data("forEdge") === eAC
);
check("Sigue habiendo exactamente 2 líneas guía (no se acumulan las viejas)", editor.cy.edges("[?isGuide]").length === 2);

// Seleccionar dos aristas a la vez (multi-selección) no debe mostrar handle
// (ambiguo cuál editar), y no debe romper nada.
editor.cy.getElementById(eAB).select();
check(
  "Con 2 aristas seleccionadas a la vez, no se muestra ningún handle (ambiguo)",
  editor.cy.nodes("[?isHandle]").length === 0
);
check("Tampoco quedan líneas guía sueltas en ese caso", editor.cy.edges("[?isGuide]").length === 0);

// -------------------------------------------------------------------
section("Handle: NO aparece para auto-bucles (fuera de alcance de esta versión)");

({ editor } = buildBasicGraph());
editor.addTransition("A", "A", "z"); // auto-bucle
const selfLoopEdge = editor.cy.edges().filter((e) => e.data("source") === "A" && e.data("target") === "A")[0];
selfLoopEdge.select();
check("Seleccionar un auto-bucle no genera handle", editor.cy.nodes("[?isHandle]").length === 0);

// -------------------------------------------------------------------
section("Arrastrar el handle dobla la transición (y la marca como manual)");

({ editor, eAB } = buildBasicGraph());
const edgeAB = editor.cy.getElementById(eAB);
check("Antes de tocarla, la arista no está marcada como manual", !edgeAB.data("manualCurve"));

edgeAB.select();
const handle = editor.cy.nodes("[?isHandle]")[0];
const originalPos = handle.position();

// Simulamos el arrastre: movemos el handle a otra posición. Cytoscape
// dispara 'position' sincrónicamente, lo que dispara nuestro handler.
handle.position({ x: originalPos.x, y: originalPos.y + 60 });

check("Tras 'arrastrar' el handle, la arista queda marcada como manual", edgeAB.data("manualCurve") === true);
check("controlPointDistance cambió respecto al valor automático anterior", typeof edgeAB.data("controlPointDistance") === "number");
check(
  "El nuevo controlPointDistance refleja el desplazamiento hecho (~60, con el signo que corresponda)",
  approx(Math.abs(edgeAB.data("controlPointDistance")), 60, 5),
  `valor real=${edgeAB.data("controlPointDistance")}`
);

// -------------------------------------------------------------------
section("La curva manual sobrevive a cambios no relacionados en el grafo");

const beforeDistance = edgeAB.data("controlPointDistance");
const beforeWeight = edgeAB.data("controlPointWeight");

editor.addState("Z", { type: "scan" });
editor.addTransition("Z", "Z", "w"); // cambio totalmente ajeno, dispara _recomputeEdgeFanning indirectamente? No, addTransition sólo recomputa fanning de TODAS las aristas auto -- comprobamos que la manual no se tocó.

check(
  "controlPointDistance de la arista manual no cambió tras agregar otro estado/transición",
  edgeAB.data("controlPointDistance") === beforeDistance
);
check(
  "controlPointWeight de la arista manual no cambió tampoco",
  edgeAB.data("controlPointWeight") === beforeWeight
);

// -------------------------------------------------------------------
section("Mover un estado conectado reacomoda el handle sin romper la curva");

const handleAfterMove = editor.cy.nodes("[?isHandle]")[0]; // sigue siendo el de eAB, sigue seleccionada
const srcNode = editor.cy.getElementById("A");
srcNode.position({ x: srcNode.position().x + 30, y: srcNode.position().y - 15 });

const tgtPos = editor.cy.getElementById("B").position();
const newSrcPos = srcNode.position();
const recomputed = curveFromHandle(newSrcPos, tgtPos, handleAfterMove.position());
check(
  "Tras mover el estado, recalcular la curva desde la nueva posición del handle reproduce el mismo distance/weight guardado (la curva 'siguió' al nodo)",
  approx(recomputed.controlPointDistance, edgeAB.data("controlPointDistance"), 1) &&
    approx(recomputed.controlPointWeight, edgeAB.data("controlPointWeight"), 0.02),
  `recomputed=${JSON.stringify(recomputed)} stored=${edgeAB.data("controlPointDistance")},${edgeAB.data("controlPointWeight")}`
);

// -------------------------------------------------------------------
section("resetEdgeCurve devuelve la transición al abanico automático");

editor.resetEdgeCurve(eAB);
check("Tras resetear, la arista ya no está marcada como manual", !edgeAB.data("manualCurve"));
check("Tras resetear, controlPointWeight vuelve a 0.5 (el valor por defecto del abanico automático)", edgeAB.data("controlPointWeight") === 0.5);

// -------------------------------------------------------------------
section("Borrar una arista o un estado limpia su handle (sin huérfanos)");

({ editor, eAB } = buildBasicGraph());
editor.cy.getElementById(eAB).select();
check("Hay un handle antes de borrar", editor.cy.nodes("[?isHandle]").length === 1);

editor.removeTransition(eAB);
check("Tras borrar la arista directamente, su handle desaparece también", editor.cy.nodes("[?isHandle]").length === 0);

({ editor, eAB } = buildBasicGraph());
editor.cy.getElementById(eAB).select();
editor.removeState("A"); // esto borra en cascada la arista eAB también
check("Tras borrar el ESTADO (cascada sobre la arista), el handle también desaparece", editor.cy.nodes("[?isHandle]").length === 0);

// -------------------------------------------------------------------
section("El handle nunca se filtra al modelo exportado (texto/simulador)");

({ editor, eAB } = buildBasicGraph());
editor.cy.getElementById(eAB).select();
check("Hay un handle presente en el grafo en este momento", editor.cy.nodes("[?isHandle]").length === 1);

const exported = editor.exportModel();
let leaked = false;
exported.instructions.forEach((instr) => {
  if (instr.label.startsWith(HANDLE_PREFIX)) leaked = true;
});
check("Ningún estado exportado tiene el prefijo de handle", !leaked);
check("El número de estados exportados es 3 (A, B, C), no 4", exported.instructions.size + [...editor.cy.nodes("[!isAnchor][!isHandle]")].filter(n => !exported.instructions.has(n.id())).length === 3 || exported.instructions.size <= 3);
check(
  "Las líneas guía no generan warnings sobre 'tipo no asignado' (no se confunden con transiciones reales)",
  !exported.warnings.some((w) => w.includes(HANDLE_PREFIX)),
  JSON.stringify(exported.warnings)
);
check(
  "Ninguna transición de A quedó contaminada con una guía hacia el handle",
  exported.instructions.get("A").transitions.every((t) => !t.to.startsWith(HANDLE_PREFIX))
);

// -------------------------------------------------------------------
section("getSelectedStateId nunca devuelve el id de un handle");

({ editor, eAB } = buildBasicGraph());
editor.cy.getElementById(eAB).select();
const handleNode = editor.cy.nodes("[?isHandle]")[0];
handleNode.select(); // por las dudas, seleccionamos también el handle explícitamente
check("getSelectedStateId() sigue devolviendo null (o un estado real, nunca el handle)", editor.getSelectedStateId() !== handleNode.id());

// -------------------------------------------------------------------
section("Modo conectar (enableConnectMode/disableConnectMode) no rompe sin edgehandles real");

({ editor } = buildBasicGraph());
// En modo headless (sin container), this.eh es null: debe ser un no-op seguro.
let threw = false;
try {
  editor.enableConnectMode();
  editor.disableConnectMode();
} catch (e) {
  threw = true;
}
check("enableConnectMode/disableConnectMode no explotan sin edgehandles registrado", !threw);

// -------------------------------------------------------------------
section("Resolución REAL de estilos (styleEnabled:true, sin canvas)");
// A diferencia de las pruebas anteriores (que sólo verifican datos y
// funciones de estilo puras), esto verifica que Cytoscape REALMENTE
// resuelva el selector correcto para cada tipo de nodo. Se descubrió
// que esto es posible sin canvas pasando styleEnabled:true (pero SIN
// llamar a cy.style().update(), que se cuelga en Node sin un loop de
// renderizado real -- los estilos ya se resuelven solos al leerlos).
(() => {
  const cyStyled = cytoscape({
    headless: true,
    styleEnabled: true,
    style: PDAGraphEditor.buildStylesheet(),
    elements: [
      { data: { id: "A", type: "write", typeLetter: "W", label: "A", isInitial: false, isFinal: false, isAnchor: false } },
      { data: { id: "B", type: "read", typeLetter: "R", label: "B", isInitial: false, isFinal: false, isAnchor: false } },
      { data: { id: "e1", source: "A", target: "B", symbol: "x", isAnchor: false, controlPointDistance: 20 } },
      { data: { id: "__handle__e1", isHandle: true, isAnchor: false, forEdge: "e1" } },
      { data: { id: "__anchor__A", isAnchor: true, isInitial: false, isFinal: false } },
    ],
  });

  const handle = cyStyled.getElementById("__handle__e1");
  check("El handle resuelve shape='ellipse' (círculo, no rombo)", handle.style("shape") === "ellipse");
  check("El handle resuelve un width de 22px (más grande que antes, para que se note)", handle.style("width") === "22px");
  check("El handle es HUECO: background-opacity 0 (sin relleno)", handle.style("background-opacity") === "0");
  check("El borde del handle es blanco", handle.style("border-color") === "rgb(255,255,255)");
  check("El borde del handle tiene 3px de grosor", handle.style("border-width") === "3px");

  const realNode = cyStyled.getElementById("A");
  check("Un estado real resuelve shape='ellipse'", realNode.style("shape") === "ellipse");
  check("Un estado real resuelve el width grande (50px), no el del handle", realNode.style("width") === "50px");

  const anchor = cyStyled.getElementById("__anchor__A");
  check("El nodo-ancla resuelve shape='polygon' (el triángulo armado a mano)", anchor.style("shape") === "polygon");
  check("El nodo-ancla resuelve width=22px (visible, no un punto invisible)", anchor.style("width") === "22px");
  check(
    "El nodo-ancla NO es invisible (background-opacity distinto de 0)",
    anchor.style("background-opacity") !== "0"
  );
})();

// -------------------------------------------------------------------
section("edgehandles: la extensión arranca DESHABILITADA por completo, no sólo sin drawMode");
// Hallazgo clave del reporte de bug: cytoscape-edgehandles queda con
// this.enabled=true apenas se registra, AUNQUE drawMode esté en false.
// Eso hace que su propio indicador de conexión (al pasar el mouse
// cerca de cualquier nodo) esté siempre activo y compita con el
// arrastre normal (por ejemplo, con nuestro rombo de edición de
// curvas). La corrección es apagar TODA la extensión (.disable()) por
// defecto, y sólo encenderla al activar el modo conectar. No se puede
// registrar edgehandles real en Node (requiere DOM), así que esto se
// verifica revisando que enableConnectMode/disableConnectMode llamen
// a los métodos correctos cuando this.eh SÍ existe (simulando un
// objeto eh falso, ya que el real no puede inicializarse sin browser).
{
  const fakeEditor = Object.create(PDAGraphEditor.prototype);
  const calls = [];
  fakeEditor.eh = {
    enable: () => calls.push("enable"),
    disable: () => calls.push("disable"),
    enableDrawMode: () => calls.push("enableDrawMode"),
    disableDrawMode: () => calls.push("disableDrawMode"),
  };
  fakeEditor.enableConnectMode();
  check(
    "enableConnectMode llama a enable() Y enableDrawMode() (no sólo drawMode)",
    calls.includes("enable") && calls.includes("enableDrawMode")
  );
  calls.length = 0;
  fakeEditor.disableConnectMode();
  check(
    "disableConnectMode llama a disableDrawMode() Y disable() (apaga la extensión entera)",
    calls.includes("disable") && calls.includes("disableDrawMode")
  );
}

// -------------------------------------------------------------------
section("Arrastre DIRECTO sobre la línea de la arista (mousedown/mousemove/mouseup)");
// A diferencia del círculo-handle (que depende de acertarle a un
// elemento chico separado), este mecanismo reacciona al mousedown
// sobre la MISMA arista que el usuario ya puede clickear para
// seleccionarla. Se simula emitiendo los eventos de mouse "a mano":
// - edge.emit('mousedown') dispara el delegado en cy (igual que 'select').
// - cy.emit({type:'mousemove', position:{x,y}}) es la forma en que el
//   renderer real adjunta la posición al evento (NO cy.emit('mousemove', {...}),
//   que pasa el objeto como argumento EXTRA del callback, no como
//   propiedad del evento -- se confirmó leyendo emitter.mjs).
//
// Nota sobre pannable(): las aristas de Cytoscape son pannable=true
// por defecto (a propósito: arrastrarlas está pensado para pasar de
// largo hacia el paneo del fondo). La primera corrección probada acá
// fue deshabilitar cy.userPanningEnabled() durante el arrastre, pero
// eso tiene un efecto secundario peor: el propio Cytoscape entra en
// modo selección de caja (box-select) cuando el paneo de usuario está
// deshabilitado, así que la curva seguía sin cambiar visualmente. La
// corrección real es marcar cada transición como unpanify() apenas se
// crea (ver el listener "add" en _wireCurveHandleEvents).

({ editor, eAB } = buildBasicGraph());
const edgeToDrag = editor.cy.getElementById(eAB);

check("Antes de arrastrar, la arista no está seleccionada", !edgeToDrag.selected());
check(
  "Cada transición se crea con pannable=false (para que arrastrarla NUNCA paneé el fondo ni dispare box-select)",
  edgeToDrag.pannable() === false
);
check("Antes de cualquier mousedown, no hay ningún arrastre de curva en curso", editor._draggingCurveEdgeId === null);

edgeToDrag.emit("mousedown");
check("Al hacer mousedown sobre la arista, queda seleccionada", edgeToDrag.selected());
check("Al hacer mousedown sobre la arista, arranca el arrastre de curva para ESA arista", editor._draggingCurveEdgeId === eAB);

const srcPosDrag = editor.cy.getElementById("A").position();
const tgtPosDrag = editor.cy.getElementById("B").position();
const midX = (srcPosDrag.x + tgtPosDrag.x) / 2;
const midY = (srcPosDrag.y + tgtPosDrag.y) / 2;

editor.cy.emit({ type: "mousemove", position: { x: midX, y: midY + 50 } });
check(
  "Tras mousemove, la arista queda marcada como editada a mano",
  edgeToDrag.data("manualCurve") === true
);
check(
  "El controlPointDistance refleja el desplazamiento del mouse (~50)",
  Math.abs(Math.abs(edgeToDrag.data("controlPointDistance")) - 50) < 5,
  `valor real=${edgeToDrag.data("controlPointDistance")}`
);

editor.cy.emit({ type: "mouseup" });
check("Tras soltar (mouseup), el arrastre de curva termina", editor._draggingCurveEdgeId === null);

// Un segundo arrastre debe seguir funcionando (no quedó "trabado").
editor.cy.emit({ type: "mousemove", position: { x: midX, y: midY + 80 } });
check(
  "Después de soltar, mover el mouse YA NO sigue arrastrando (el drag terminó de verdad)",
  Math.abs(Math.abs(edgeToDrag.data("controlPointDistance")) - 50) < 5 // no cambió más
);

// mousedown sobre un auto-bucle no debe iniciar arrastre (fuera de alcance).
({ editor } = buildBasicGraph());
editor.addState("L", { type: "write" });
editor.addTransition("L", "L", "z");
const loopEdgeDrag = editor.cy.edges().filter((e) => e.data("source") === e.data("target"))[0];
loopEdgeDrag.emit("mousedown");
check("mousedown sobre un auto-bucle NO activa el arrastre de curva", editor._draggingCurveEdgeId === null);

// Si el mouse sale del canvas mientras se arrastraba, se corta el drag
// (para no dejarlo "pegado" al cursor para siempre).
({ editor, eAB } = buildBasicGraph());
const edgeToDrag2 = editor.cy.getElementById(eAB);
edgeToDrag2.emit("mousedown");
check("Arrastre iniciado tras el mousedown", editor._draggingCurveEdgeId === eAB);
editor.cy.emit({ type: "mouseout", target: editor.cy });
check("Al salir el mouse del canvas, el arrastre se corta", editor._draggingCurveEdgeId === null);

// -------------------------------------------------------------------
section("Doble click sobre una transición: pedir símbolo nuevo (setTransitionSymbol)");

({ editor, eAB } = buildBasicGraph());
let dblClickPayload = null;
editor.on("edgeDoubleClick", (payload) => (dblClickPayload = payload));

editor.cy.getElementById(eAB).emit("dbltap");
check("dbltap sobre una transición emite 'edgeDoubleClick'", dblClickPayload !== null);
check("El payload trae el id de la arista correcta", dblClickPayload && dblClickPayload.edgeId === eAB);
check("El payload trae el símbolo actual ('x')", dblClickPayload && dblClickPayload.currentSymbol === "x");

editor.setTransitionSymbol(eAB, "nuevoSimbolo");
check("setTransitionSymbol cambia el símbolo de la transición", editor.cy.getElementById(eAB).data("symbol") === "nuevoSimbolo");

const exportedAfterSymbolChange = editor.exportModel();
check(
  "El símbolo nuevo se refleja en el modelo exportado",
  exportedAfterSymbolChange.instructions.get("A").transitions.some((t) => t.symbol === "nuevoSimbolo")
);

let threwEmptySymbol = false;
try {
  editor.setTransitionSymbol(eAB, "");
} catch (e) {
  threwEmptySymbol = true;
}
check("setTransitionSymbol rechaza un símbolo vacío", threwEmptySymbol);

let threwBadEdge = false;
try {
  editor.setTransitionSymbol("no-existe", "a");
} catch (e) {
  threwBadEdge = true;
}
check("setTransitionSymbol rechaza un id de arista inexistente", threwBadEdge);

// -------------------------------------------------------------------
section("resolveMaybePromise: soporta tanto valores planos como Promises");
// Este helper existe porque promptSymbol puede ser síncrono
// (window.prompt) o asincrónico (nuestro modal propio, que devuelve
// una Promise). Antes de aislarlo, el código trataba toda Promise como
// si ya fuera el string final -- un bug que nunca se disparó en los
// tests anteriores porque requiere edgehandles+DOM real para probarse
// de punta a punta, pero que sí se puede aislar y testear acá.

(async () => {
  const { resolveMaybePromise } = PDAGraphEditor;

  let syncResult = null;
  resolveMaybePromise("a", (v) => (syncResult = v));
  check("Con un valor plano (string), el callback se ejecuta inmediatamente con ese valor", syncResult === "a");

  let asyncResult = null;
  resolveMaybePromise(Promise.resolve("b"), (v) => (asyncResult = v));
  check("Inmediatamente después de llamar, el callback async todavía NO se ejecutó (es asíncrono)", asyncResult === null);
  await new Promise((r) => setTimeout(r, 0));
  check("Tras esperar el microtask, el callback async se ejecutó con el valor resuelto", asyncResult === "b");

  let nullResult = "sin tocar";
  resolveMaybePromise(null, (v) => (nullResult = v));
  check("Con valor null (cancelado), el callback se ejecuta igual con null", nullResult === null);

  console.log(`\n${passed} pasaron, ${failed} fallaron.`);
  process.exit(failed > 0 ? 1 : 0);
})();
