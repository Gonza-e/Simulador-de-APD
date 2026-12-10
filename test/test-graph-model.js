/**
 * Verifica que la conversión modelo -> elementos Cytoscape -> modelo
 * sea "semánticamente" fiel: el autómata reconstruido debe aceptar/
 * rechazar exactamente los mismos strings que el original, usando una
 * instancia REAL (aunque headless, sin ventana) de Cytoscape.
 */
const cytoscape = require("cytoscape");
const { parseProgram } = require("../js/automatas-pila/parser.js");
const { simulate } = require("../js/automatas-pila/simulator.js");
const { modelToElements, elementsToModel } = require("../js/automatas-pila/graph-model.js");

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

const programs = {
  Ldp: `
    1] scan ((,2) ([,3) (),4) (],5)
    2] write (a,1)
    3] write (b,1)
    4] read (a,1)
    5] read (b,1)
    I = {1}
    F = {1}
  `,
  Mcm: `
    1] scan (a,2) (b,3) (c,4)
    2] write (a,1)
    3] write (b,1)
    4] scan (a,5) (b,6)
    5] read (a,4)
    6] read (b,4)
    I = {1}
    F = {4}
  `,
  Mmi: `
    1] scan (a,2) (b,3)
    2] write (a,1) (a,4)
    3] write (b,1) (b,4)
    4] scan (a,5) (b,6)
    5] read (a,4)
    6] read (b,4)
    I = {1}
    F = {4}
  `,
};

const testStrings = {
  Ldp: ["", "()", "[]", "[()]()", "(]", "((", "())", "[(])"],
  Mcm: ["c", "abcba", "abca", "aacaa", "aac", "ababcbaba"],
  Mmi: ["", "aa", "aabbaa", "aabbab", "abba", "ab", "abab", "baab"],
};

Object.keys(programs).forEach((name) => {
  section(`Round-trip: ${name}`);

  const original = parseProgram(programs[name]);
  check(`${name}: parseo original sin errores`, original.errors.length === 0);

  // modelo -> elementos cytoscape
  const elements = modelToElements(original);
  check(
    `${name}: se generaron nodos y aristas`,
    elements.nodes.length > 0 && elements.edges.length > 0
  );

  // cargar en una instancia real (headless) de cytoscape
  const cy = cytoscape({ headless: true, elements });

  // elementos cytoscape -> modelo de vuelta
  const rebuilt = elementsToModel(cy);
  check(`${name}: reconstrucción sin warnings`, rebuilt.warnings.length === 0, JSON.stringify(rebuilt.warnings));
  check(
    `${name}: mismo número de instrucciones tras el round-trip`,
    rebuilt.instructions.size === original.instructions.size,
    `original=${original.instructions.size} reconstruido=${rebuilt.instructions.size}`
  );
  check(
    `${name}: mismos estados iniciales`,
    setsEqual(rebuilt.initialStates, original.initialStates)
  );
  check(
    `${name}: mismos estados finales`,
    setsEqual(rebuilt.finalStates, original.finalStates)
  );

  // Equivalencia semántica real: correr el simulador sobre AMBOS modelos
  // con una batería de strings y comparar resultados uno a uno.
  let allMatch = true;
  const mismatches = [];
  testStrings[name].forEach((str) => {
    const rOriginal = simulate(original, str.split("")).accepted;
    const rRebuilt = simulate(rebuilt, str.split("")).accepted;
    if (rOriginal !== rRebuilt) {
      allMatch = false;
      mismatches.push(`"${str}": original=${rOriginal} reconstruido=${rRebuilt}`);
    }
  });
  check(
    `${name}: el simulador da resultados idénticos en original vs. reconstruido (${testStrings[name].length} strings)`,
    allMatch,
    mismatches.join(" | ")
  );
});

function setsEqual(a, b) {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}

// -------------------------------------------------------------------
// Caso: estado "de detención" (referenciado como destino pero sin
// instrucción propia). El modelo debe generar igual un nodo para él
// (type=null) y no debe romper la conversión.
// -------------------------------------------------------------------
section("Estado de detención sin instrucción propia");

const withHalt = parseProgram(`
  1] scan (a,2)
  I = {1}
  F = {2}
`);
check("withHalt: sin errores", withHalt.errors.length === 0);
const haltElements = modelToElements(withHalt);
const haltNode = haltElements.nodes.find((n) => n.data.id === "2");
check("Existe nodo para el estado de detención '2'", !!haltNode);
check("El estado de detención tiene type=null", haltNode && haltNode.data.type === null);
check("El estado de detención está marcado como final", haltNode && haltNode.data.isFinal === true);

const cyHalt = cytoscape({ headless: true, elements: haltElements });
const rebuiltHalt = elementsToModel(cyHalt);
check(
  "Tras reconstruir, el simulador acepta 'a' igual que el original",
  simulate(withHalt, ["a"]).accepted === simulate(rebuiltHalt, ["a"]).accepted &&
    simulate(withHalt, ["a"]).accepted === true
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
