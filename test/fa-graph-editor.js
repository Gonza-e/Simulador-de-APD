/**
 * Tests del editor gráfico de AEF (fa-graph-editor / fa-graph-model).
 *
 * Cubre el modo λ que usa la pantalla AEF-λ → AEFND:
 *   - una transición vacía se convierte en λ;
 *   - λ se puede escribir como λ, lambda o ε;
 *   - el round-trip modelo → Cytoscape → modelo conserva las transiciones λ;
 *   - el editor del AEFND sigue rechazando λ al editarlas a mano.
 */
const cytoscape = require("cytoscape");
const FAGraphEditor = require("../js/automatas-finitos/fa-graph-editor.js");
const FAGraphModel = require("../js/automatas-finitos/fa-graph-model.js");
const FAParser = require("../js/automatas-finitos/fa-parser.js");
const FA = require("../js/automatas-finitos/fa-model.js");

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

function expectThrows(fn, pattern) {
  try {
    fn();
    return { threw: false };
  } catch (error) {
    return {
      threw: true,
      matches: pattern ? pattern.test(error.message) : true,
      message: error.message,
    };
  }
}

// -------------------------------------------------------------------
section("normalizeSymbols con y sin λ");

check(
  "Con allowLambda, el campo vacío produce λ",
  FAGraphEditor.normalizeSymbols("", { allowLambda: true }).join(",") === "λ"
);
check(
  "Con allowLambda, 'lambda' se normaliza a λ",
  FAGraphEditor.normalizeSymbols("lambda", { allowLambda: true }).join(",") === "λ"
);
check(
  "Con allowLambda, 'ε' se normaliza a λ",
  FAGraphEditor.normalizeSymbols("ε", { allowLambda: true }).join(",") === "λ"
);
check(
  "Sin allowLambda, λ se rechaza",
  expectThrows(
    () => FAGraphEditor.normalizeSymbols("λ"),
    /No se permiten transiciones λ/
  ).threw
);
check(
  "Sin allowLambda, el campo vacío se rechaza",
  expectThrows(() => FAGraphEditor.normalizeSymbols(""), /no puede estar vacío/)
    .threw
);

// -------------------------------------------------------------------
section("Editor AEF-λ: alta y edición de transiciones λ");

const editor = new FAGraphEditor(null, { cytoscape, allowLambda: true });
editor.addState("A");
editor.addState("B");

const lambdaEdgeId = editor.addTransition("A", "B", "");
let model = editor.exportModel();
check(
  "addTransition('', '') crea A –λ→ B",
  FA.destinations(model, "A", "λ").indexOf("B") !== -1
);
check(
  "La arista se rotula λ",
  editor.cy.getElementById(lambdaEdgeId).data("symbol") === "λ"
);
check(
  "La arista queda marcada como λ para el estilo",
  editor.cy.getElementById(lambdaEdgeId).data("isLambda") === true
);

editor.addTransition("A", "B", "0,λ");
check(
  "Se pueden combinar símbolos normales con λ en una misma arista",
  editor.cy.getElementById(lambdaEdgeId).data("symbol") === "λ,0"
);

editor.setTransitionSymbols(lambdaEdgeId, "ε");
model = editor.exportModel();
check(
  "Cambiar los símbolos a ε deja solamente λ",
  editor.cy.getElementById(lambdaEdgeId).data("symbol") === "λ" &&
    FA.destinations(model, "A", "λ").indexOf("B") !== -1 &&
    FA.destinations(model, "A", "0").length === 0
);

// -------------------------------------------------------------------
section("Round-trip modelo ↔ Cytoscape con λ");

const parsed = FAParser.parse(
  ["A, λ -> B", "B, 0 -> A", "I = {A}", "F = {B}"].join("\n")
);
check("El texto de entrada parsea sin errores", parsed.ok);

const elements = FAGraphModel.modelToElements(parsed.model);
const lambdaElement = elements.edges.find(function (edge) {
  return edge.data.source === "A" && edge.data.target === "B";
});
check(
  "modelToElements genera la arista λ (antes se perdía)",
  lambdaElement && lambdaElement.data.symbols.indexOf("λ") !== -1,
  JSON.stringify(lambdaElement)
);

const cy = cytoscape({ headless: true, elements: elements.nodes.concat(elements.edges) });
const rebuilt = FAGraphModel.elementsToModel(cy);
check(
  "elementsToModel reconstruye la transición λ",
  FA.destinations(rebuilt, "A", "λ").indexOf("B") !== -1
);

const loadedEditor = new FAGraphEditor(null, { cytoscape, allowLambda: true });
loadedEditor.loadModel(parsed.model);
const loadedModel = loadedEditor.exportModel();
check(
  "loadModel conserva la transición λ",
  FA.destinations(loadedModel, "A", "λ").indexOf("B") !== -1
);

// -------------------------------------------------------------------
section("Editor AEFND: sigue rechazando λ al editarlas a mano");

const strictEditor = new FAGraphEditor(null, { cytoscape });
strictEditor.addState("A");
strictEditor.addState("B");

check(
  "addTransition rechaza λ explícita",
  expectThrows(
    () => strictEditor.addTransition("A", "B", "λ"),
    /No se permiten transiciones λ/
  ).threw
);
check(
  "addTransition rechaza el campo vacío",
  expectThrows(
    () => strictEditor.addTransition("A", "B", ""),
    /no puede estar vacío/
  ).threw
);

// Un texto importado con λ igual se muestra en el grafo; la conversión
// AEFND → AEFD es la que después informa el error.
strictEditor.loadModel(parsed.model);
check(
  "loadModel no oculta una λ importada por texto",
  FA.destinations(strictEditor.exportModel(), "A", "λ").indexOf("B") !== -1
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
