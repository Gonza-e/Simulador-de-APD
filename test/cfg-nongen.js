/**
 * Tests de eliminación de producciones no generativas (js/cfg-nongen.js).
 *
 * Dorado principal: Ej. 6 del apunte, con 15 producciones y los símbolos
 * [AA], [AC], [ABC] y [BC].
 */
const CFG = require("../js/cfg-grammar.js");
const CFGNongen = require("../js/cfg-nongen.js");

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

function sameSet(actual, expected) {
  if (!actual || actual.length !== expected.length) return false;
  const set = new Set(actual);
  if (set.size !== expected.length) return false;
  return expected.every((value) => set.has(value));
}

function format(value) {
  return JSON.stringify(value);
}

function texts(productions) {
  return productions.map((production) => CFG.formatProduction(production));
}

function pathSymbols(result) {
  return result.paths.map((path) => path.symbol);
}

function findPath(result, symbol) {
  return result.paths.find((path) => path.symbol === symbol);
}

function findRule2Group(result, symbol) {
  return result.rule2Groups.find((group) => group.symbol === symbol);
}

// ===================================================================
section("Apunte, Ej. 6: Σ→A|B; A→B|C|aB|b; B→C; C→Aa|B");

const grammar6 = CFG.parse(`Σ → A | B
A → B | C | aB | b
B → C
C → Aa | B`);
const result6 = CFGNongen.analyze(grammar6);

check("El análisis es válido", result6.ok === true, format(result6.errors));
check(
  "Q = { A, B, C }",
  sameSet(result6.Q, ["A", "B", "C"]),
  format(result6.Q)
);
check("I = { A, B }", sameSet(result6.I, ["A", "B"]), format(result6.I));
check("F = { A, C }", sameSet(result6.F, ["A", "C"]), format(result6.F));
check(
  "Las producciones no generativas son A→B, A→C, B→C y C→B",
  sameSet(texts(result6.unitProductions), [
    "A → B",
    "A → C",
    "B → C",
    "C → B",
  ]),
  format(texts(result6.unitProductions))
);

check(
  "Se generan los cuatro caminos simples",
  sameSet(pathSymbols(result6), ["[AA]", "[AC]", "[ABC]", "[BC]"]),
  format(pathSymbols(result6))
);
check(
  "El camino vacío en A se llama [AA]",
  findPath(result6, "[AA]") &&
    sameSet(findPath(result6, "[AA]").states, ["A"])
);
check(
  "El camino A→C se llama [AC]",
  findPath(result6, "[AC]") &&
    findPath(result6, "[AC]").states.join("") === "AC"
);
check(
  "El camino A→B→C se llama [ABC]",
  findPath(result6, "[ABC]") &&
    findPath(result6, "[ABC]").states.join("") === "ABC"
);
check(
  "El camino B→C se llama [BC]",
  findPath(result6, "[BC]") &&
    findPath(result6, "[BC]").states.join("") === "BC"
);

check(
  "Regla 1: Σ → [AA] | [AC] | [ABC] | [BC]",
  sameSet(texts(result6.rule1), [
    "Σ → [AA]",
    "Σ → [AC]",
    "Σ → [ABC]",
    "Σ → [BC]",
  ]),
  format(texts(result6.rule1))
);

check(
  "La gramática resultante tiene 15 producciones",
  result6.result.P.length === 15,
  String(result6.result.P.length)
);

const expected6 =
  "Σ → [AA] | [AC] | [ABC] | [BC]\n" +
  "[AA] → a[BC] | b\n" +
  "[AC] → [AA]a | [AC]a | [ABC]a\n" +
  "[ABC] → [AA]a | [AC]a | [ABC]a\n" +
  "[BC] → [AA]a | [AC]a | [ABC]a";

check(
  "La gramática resultante coincide con el dorado",
  result6.resultText === expected6,
  result6.resultText
);

const groupAA6 = findRule2Group(result6, "[AA]");
check(
  "[AA] genera a[BC] y b",
  groupAA6 &&
    groupAA6.groups.length === 2 &&
    sameSet(
      groupAA6.groups[0].generated.map((entry) => CFG.formatRhs(entry.rhs)),
      ["a[BC]"]
    ) &&
    sameSet(
      groupAA6.groups[1].generated.map((entry) => CFG.formatRhs(entry.rhs)),
      ["b"]
    ),
  groupAA6 ? format(groupAA6) : "sin grupo"
);

["[AC]", "[ABC]", "[BC]"].forEach(function (symbol) {
  const group = findRule2Group(result6, symbol);
  check(
    symbol + " genera las tres variantes de C → Aa",
    group &&
      group.groups.length === 1 &&
      sameSet(
        group.groups[0].generated.map((entry) => CFG.formatRhs(entry.rhs)),
        ["[AA]a", "[AC]a", "[ABC]a"]
      ),
    group ? format(group) : "sin grupo"
  );
});

check(
  "N del resultado: [AA], [ABC], [AC], [BC]",
  sameSet(result6.result.N, ["[AA]", "[ABC]", "[AC]", "[BC]"]),
  format(result6.result.N)
);
check(
  "T del resultado: a, b",
  sameSet(result6.result.T, ["a", "b"]),
  format(result6.result.T)
);
check(
  "El resultado se vuelve a parsear",
  CFG.parse(result6.resultText).ok === true,
  format(CFG.parse(result6.resultText).errors)
);
check(
  "No hay avisos en el caso dorado",
  result6.warnings.length === 0,
  format(result6.warnings)
);

// ===================================================================
section("Gramática sin producciones no generativas");

const noUnits = CFG.parse("Σ → aA\nA → b");
const noUnitsResult = CFGNongen.analyze(noUnits);

check("El análisis es válido", noUnitsResult.ok === true);
check("I = ∅", noUnitsResult.I.length === 0);
check("F = { A }", sameSet(noUnitsResult.F, ["A"]));
check(
  "Se genera el camino vacío [AA]",
  sameSet(pathSymbols(noUnitsResult), ["[AA]"])
);
check(
  "El resultado es Σ→a[AA]; [AA]→b",
  noUnitsResult.resultText === "Σ → a[AA]\n[AA] → b",
  noUnitsResult.resultText
);
check(
  "Se avisa que no había producciones no generativas",
  noUnitsResult.warnings.some(
    (warning) => warning.message.indexOf("no tiene producciones no generativas") !== -1
  ),
  format(noUnitsResult.warnings)
);

// ===================================================================
section("Producción de Σ que no es no generativa + una unitaria");

const mixed = CFG.parse("Σ → aA | B\nA → b\nB → A");
const mixedResult = CFGNongen.analyze(mixed);

check("El análisis es válido", mixedResult.ok === true);
check("I = { B }", sameSet(mixedResult.I, ["B"]));
check("F = { A }", sameSet(mixedResult.F, ["A"]));
check(
  "Caminos: [AA] y [BA]",
  sameSet(pathSymbols(mixedResult), ["[AA]", "[BA]"]),
  format(pathSymbols(mixedResult))
);
check(
  "Regla 1: Σ → [BA]",
  sameSet(texts(mixedResult.rule1), ["Σ → [BA]"]),
  format(texts(mixedResult.rule1))
);
check(
  "La producción Σ→aA se conserva como Σ→a[AA]",
  mixedResult.resultText ===
    "Σ → [BA] | a[AA]\n[AA] → b\n[BA] → b",
  mixedResult.resultText
);

// ===================================================================
section("Producto cartesiano con dos no terminales en el lado derecho");

const product = CFG.parse("Σ → AB\nA → a\nB → b");
const productResult = CFGNongen.analyze(product);

check("El análisis es válido", productResult.ok === true);
check(
  "Caminos: [AA] y [BB]",
  sameSet(pathSymbols(productResult), ["[AA]", "[BB]"]),
  format(pathSymbols(productResult))
);
check(
  "La producción Σ→AB se reemplaza por Σ→[AA][BB]",
  productResult.resultText ===
    "Σ → [AA][BB]\n[AA] → a\n[BB] → b",
  productResult.resultText
);

// ===================================================================
section("Ciclo sin producciones finales");

const cycle = CFG.parse("Σ → A\nA → B\nB → A");
const cycleResult = CFGNongen.analyze(cycle);

check("El análisis es válido", cycleResult.ok === true);
check("F = ∅", cycleResult.F.length === 0);
check("No hay caminos simples", cycleResult.paths.length === 0);
check("La gramática resultante está vacía", cycleResult.resultText === "");
check(
  "Se avisa que no se generaron producciones",
  cycleResult.warnings.some(
    (warning) => warning.message.indexOf("No se generaron producciones") !== -1
  ),
  format(cycleResult.warnings)
);

// ===================================================================
section("Producción no generativa reflexiva A → A");

const selfUnit = CFG.parse("Σ → A\nA → A | a");
const selfUnitResult = CFGNongen.analyze(selfUnit);

check("El análisis es válido", selfUnitResult.ok === true);
check(
  "El único camino es [AA]",
  sameSet(pathSymbols(selfUnitResult), ["[AA]"]),
  format(pathSymbols(selfUnitResult))
);
check(
  "El auto-loop no se repite en el camino",
  selfUnitResult.paths[0].states.length === 1
);
check(
  "La gramática resultante es Σ→[AA]; [AA]→a",
  selfUnitResult.resultText === "Σ → [AA]\n[AA] → a",
  selfUnitResult.resultText
);

// ===================================================================
section("Tope de 500 caminos simples");

const layers = [
  ["A"],
  ["B", "C", "D"],
  ["E", "F", "G"],
  ["H", "I", "J"],
  ["K", "L", "M"],
  ["N", "O", "P"],
  ["Q", "R", "S"],
];
const manyLines = ["Σ → A"];

for (let i = 0; i < layers.length - 1; i++) {
  layers[i].forEach(function (from) {
    manyLines.push(from + " → " + layers[i + 1].join(" | "));
  });
}
layers[layers.length - 1].forEach(function (state) {
  manyLines.push(state + " → a");
});

const many = CFG.parse(manyLines.join("\n"));
const manyResult = CFGNongen.analyze(many);

check("La gramática de prueba es válida", many.ok === true);
check("Se detecta el exceso de caminos", manyResult.ok === false);
check(
  "El error menciona el tope de 500",
  manyResult.errors.length === 1 &&
    manyResult.errors[0].message.indexOf("500") !== -1,
  format(manyResult.errors)
);
check(
  "Se conservan los primeros 500 caminos para la traza",
  manyResult.paths.length === 500,
  String(manyResult.paths.length)
);

// ===================================================================
section("Símbolos compuestos que no se pueden renombrar");

const nested = CFG.parse("Σ → [AA]\n[AA] → a");
const nestedResult = CFGNongen.analyze(nested);

check("Se detecta el conflicto de notación", nestedResult.ok === false);
check(
  "El error explica que un símbolo compuesto no puede contener corchetes",
  nestedResult.errors.length === 1 &&
    nestedResult.errors[0].message.indexOf("corchetes") !== -1,
  format(nestedResult.errors)
);

// ===================================================================
section("Gramática vacía");

const emptyResult = CFGNongen.analyze({
  N: [],
  T: [],
  P: [],
  sigma: "Σ",
});

check("Se rechaza una gramática sin producciones", emptyResult.ok === false);
check(
  "El error avisa que la gramática está vacía",
  emptyResult.errors.length === 1 &&
    emptyResult.errors[0].message.indexOf("vacía") !== -1,
  format(emptyResult.errors)
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
