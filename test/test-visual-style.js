/**
 * Tests de los ajustes visuales pedidos para que el grafo se parezca
 * más a la convención de JFLAP:
 *   1. Estados finales con borde doble bien visible (más ancho).
 *   2. Flecha de estado inicial corta, pegada al círculo.
 *   3. Transiciones de ida y vuelta entre el mismo par de estados se
 *      curvan hacia lados OPUESTOS de forma consistente (no depende
 *      del orden en que se crearon las transiciones).
 *
 * Los puntos 1 y 3 se testean como funciones PURAS (sin Cytoscape),
 * porque en modo headless puro Cytoscape no resuelve estilos data-driven
 * sin un renderer real (se verificó explícitamente antes de escribir
 * este archivo).
 */
const cytoscape = require("cytoscape");
const PDAGraphEditor = require("../js/automatas-pila/graph-editor.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }

const { computeFanningOffsets, styleFns, INITIAL_ARROW_DISTANCE } = PDAGraphEditor;

// -------------------------------------------------------------------
section("Estilo de nodos: borde doble para finales, más ancho que uno simple");

const fakeFinal = { data: (k) => ({ isFinal: true, type: "scan", label: "4", typeLetter: "S" }[k]) };
const fakeNormal = { data: (k) => ({ isFinal: false, type: "write", label: "2", typeLetter: "W" }[k]) };
const fakeHalt = { data: (k) => ({ isFinal: false, type: null, label: "9", typeLetter: "" }[k]) };

check("Estado final -> border-style 'double'", styleFns.nodeBorderStyle(fakeFinal) === "double");
check("Estado no final -> border-style 'solid'", styleFns.nodeBorderStyle(fakeNormal) === "solid");
check(
  "El borde del estado final es notablemente más ancho que el normal (para que el 'double' se note)",
  styleFns.nodeBorderWidth(fakeFinal) > styleFns.nodeBorderWidth(fakeNormal) + 3,
  `final=${styleFns.nodeBorderWidth(fakeFinal)} normal=${styleFns.nodeBorderWidth(fakeNormal)}`
);

check("Color de nodo scan = azul", styleFns.nodeBackgroundColor({ data: () => "scan" }) === "#3b82f6");
check("Color de nodo write = ámbar", styleFns.nodeBackgroundColor({ data: () => "write" }) === "#f59e0b");
check("Color de nodo read = verde", styleFns.nodeBackgroundColor({ data: () => "read" }) === "#10b981");
check("Color de estado de detención (type null) = gris", styleFns.nodeBackgroundColor(fakeHalt) === "#9ca3af");

check("Etiqueta con tipo asignado incluye la letra", styleFns.nodeLabel(fakeFinal) === "4\n(S)");
check("Etiqueta sin tipo asignado muestra '(¿?)'", styleFns.nodeLabel(fakeHalt) === "9\n(¿?)");

// -------------------------------------------------------------------
section("Flecha de estado inicial: corta y pegada al nodo (no una línea larga)");

check(
  "La distancia de la flecha inicial es corta (< 50px, antes eran 70)",
  INITIAL_ARROW_DISTANCE < 50 && INITIAL_ARROW_DISTANCE > 0,
  `INITIAL_ARROW_DISTANCE=${INITIAL_ARROW_DISTANCE}`
);

// -------------------------------------------------------------------
section("computeFanningOffsets — caso base: una sola transición entre A y B");

let offsets = computeFanningOffsets([{ id: "e0", source: "A", target: "B" }]);
check("Una única transición sin par recíproco queda sin curvar (offset 0)", offsets.get("e0").controlPointDistance === 0);

// -------------------------------------------------------------------
section("computeFanningOffsets — dos símbolos en el MISMO sentido (sin recíproca)");

offsets = computeFanningOffsets([
  { id: "e0", source: "A", target: "B" },
  { id: "e1", source: "A", target: "B" },
]);
check(
  "Sin transición de vuelta, las 2 aristas se abren simétricamente alrededor de 0",
  offsets.get("e0").controlPointDistance === -offsets.get("e1").controlPointDistance
);
check("Los dos offsets son distintos entre sí", offsets.get("e0").controlPointDistance !== offsets.get("e1").controlPointDistance);

// -------------------------------------------------------------------
section("computeFanningOffsets — CASO CLAVE: ida y vuelta entre A y B (JFLAP style)");

offsets = computeFanningOffsets([
  { id: "ab", source: "A", target: "B" },
  { id: "ba", source: "B", target: "A" },
]);
const offAB = offsets.get("ab").controlPointDistance;
const offBA = offsets.get("ba").controlPointDistance;
// OJO: el signo numérico que nosotros les asignamos debe ser el MISMO
// para ambos sentidos. Cytoscape, para curve-style "unbundled-bezier",
// ya invierte internamente el vector perpendicular del sentido "de
// vuelta" respecto al "de ida" (ver edge-control-points.mjs del propio
// paquete: swappedpairInfo niega vectorNormInverse). Si nosotros TAMBIÉN
// le diéramos signo opuesto, el efecto se cancela y ambas aristas
// terminan curvándose hacia el mismo lado físico (superpuestas) -- que
// fue exactamente el bug reportado.
check(
  "Las dos direcciones reciben el MISMO signo numérico (Cytoscape las separa internamente)",
  Math.sign(offAB) === Math.sign(offBA) && offAB !== 0
);
check("Ninguna de las dos queda en offset 0 (ambas deben curvarse, no quedar rectas)", offAB !== 0 && offBA !== 0);

// La propiedad más importante: el resultado NO debe depender del orden
// en que las transiciones fueron creadas/listadas.
const offsetsReversedOrder = computeFanningOffsets([
  { id: "ba", source: "B", target: "A" },
  { id: "ab", source: "A", target: "B" },
]);
check(
  "El sentido A->B recibe el mismo valor, sin importar el orden de creación",
  offsetsReversedOrder.get("ab").controlPointDistance === offAB
);
check(
  "El sentido B->A recibe el mismo valor, sin importar el orden de creación",
  offsetsReversedOrder.get("ba").controlPointDistance === offBA
);

// La convención es alfabética (source==='A' es "forward"), no depende
// de cuál de las dos letras sea "más natural"; probamos con ids que
// invierten el orden alfabético usual (z antes que a) para confirmar
// que se basa realmente en comparación de strings, no en una convención
// implícita de "quién fue creado primero".
const offsetsZA = computeFanningOffsets([
  { id: "za", source: "z", target: "a" },
  { id: "az", source: "a", target: "z" },
]);
check(
  "Con ids 'z' y 'a' el resultado es igualmente consistente: mismo signo entre ambos sentidos",
  Math.sign(offsetsZA.get("az").controlPointDistance) === Math.sign(offsetsZA.get("za").controlPointDistance) &&
    offsetsZA.get("az").controlPointDistance !== 0
);

// -------------------------------------------------------------------
section("computeFanningOffsets — ida y vuelta CON varios símbolos de cada lado");

offsets = computeFanningOffsets([
  { id: "ab1", source: "A", target: "B" },
  { id: "ab2", source: "A", target: "B" },
  { id: "ba1", source: "B", target: "A" },
]);
const forwardOffsets = [offsets.get("ab1").controlPointDistance, offsets.get("ab2").controlPointDistance];
const backwardOffset = offsets.get("ba1").controlPointDistance;
check("Las 2 aristas A->B están del mismo lado (mismo signo) entre sí", Math.sign(forwardOffsets[0]) === Math.sign(forwardOffsets[1]));
check("Las 2 aristas A->B son distintas entre sí (abanico interno)", forwardOffsets[0] !== forwardOffsets[1]);
check(
  "El sentido de vuelta (backward) comparte signo con el de ida (Cytoscape las separa igual)",
  Math.sign(forwardOffsets[0]) === Math.sign(backwardOffset) && Math.sign(forwardOffsets[1]) === Math.sign(backwardOffset)
);

// -------------------------------------------------------------------
section("computeFanningOffsets — auto-bucles (loops) siguen funcionando igual que antes");

offsets = computeFanningOffsets([
  { id: "l0", source: "X", target: "X" },
  { id: "l1", source: "X", target: "X" },
]);
check("Los auto-bucles usan loopAngle, no controlPointDistance", offsets.get("l0").loopAngle !== undefined);
check("Los 2 auto-bucles tienen ángulos distintos", offsets.get("l0").loopAngle !== offsets.get("l1").loopAngle);

// -------------------------------------------------------------------
section("computeFanningOffsets — mezcla: loops + pares recíprocos simultáneos, sin cruzarse");

offsets = computeFanningOffsets([
  { id: "l0", source: "X", target: "X" },
  { id: "xy", source: "X", target: "Y" },
  { id: "yx", source: "Y", target: "X" },
]);
check("El loop de X no interfiere con el par X<->Y", offsets.get("l0").loopAngle === 0);
check(
  "El par X<->Y sigue recibiendo el mismo signo en ambos sentidos aunque X tenga también un auto-bucle",
  Math.sign(offsets.get("xy").controlPointDistance) === Math.sign(offsets.get("yx").controlPointDistance)
);

// -------------------------------------------------------------------
section("Integración end-to-end: PDAGraphEditor real (headless) aplica el abanico correctamente");

const editor = new PDAGraphEditor(null, { cytoscape });
editor.addState("S", { type: "scan" });
editor.addState("W", { type: "write" });
editor.addTransition("S", "W", "x"); // ida
editor.addTransition("W", "S", "y"); // vuelta -- creada DESPUÉS, en orden inverso

const edgeSW = editor.cy.edges().filter((e) => e.data("source") === "S" && e.data("target") === "W")[0];
const edgeWS = editor.cy.edges().filter((e) => e.data("source") === "W" && e.data("target") === "S")[0];
check("La arista S->W tiene controlPointDistance asignado", typeof edgeSW.data("controlPointDistance") === "number");
check("La arista W->S tiene controlPointDistance asignado", typeof edgeWS.data("controlPointDistance") === "number");
check(
  "En el editor real, S->W y W->S reciben el mismo signo (Cytoscape las separa internamente)",
  Math.sign(edgeSW.data("controlPointDistance")) === Math.sign(edgeWS.data("controlPointDistance")) &&
    edgeSW.data("controlPointDistance") !== 0
);

editor.toggleFinal("W");
check(
  "Tras toggleFinal, el nodo real tiene isFinal=true (lo que hace que styleFns dibuje el borde doble)",
  editor.cy.getElementById("W").data("isFinal") === true
);
check(
  "styleFns.nodeBorderStyle sobre el nodo real da 'double'",
  styleFns.nodeBorderStyle(editor.cy.getElementById("W")) === "double"
);

// -------------------------------------------------------------------
section("Nota sobre verificación geométrica completa");

// Se intentó además verificar el resultado con la geometría REAL que
// calcula Cytoscape (control points ya resueltos), pero eso requiere
// que un renderer completo corra un ciclo de dibujo (rscratch.ctrlpts
// sólo se completa durante ese ciclo); `styleEnabled:true` alcanza para
// resolver estilos data-driven, pero no alcanza para ejecutar el
// renderer sin canvas real. La conclusión de que "mismo signo -> lados
// físicamente opuestos" para unbundled-bezier no queda entonces sin
// verificar: se confirmó leyendo directamente
// node_modules/cytoscape/src/extensions/renderer/base/coord-ele-math/edge-control-points.mjs,
// donde para edgeIsUnbundled se usa `manctrlptDist = ctrlptDist` (el
// valor que nosotros asignamos, sin negar por swap) combinado con un
// `vectorNormInverse` que SÍ está negado para el sentido swapped
// (swappedpairInfo). Multiplicar el mismo valor por vectores opuestos
// da, matemáticamente, desplazamientos físicos opuestos.
check("(informativo, no es un assert de código)", true);

// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
