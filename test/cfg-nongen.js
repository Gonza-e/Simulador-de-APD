/**
 * Tests de eliminación de producciones no generativas (js/gramaticas-libres-contexto/cfg-nongen.js).
 *
 * Dorado principal: Ej. 6 del apunte, con 15 producciones y los símbolos
 * [AA], [AC], [ABC] y [BC].
 *
 * Las definiciones siguen el apunte SSL3, sección 2.2.4:
 *   Q = no terminales que participan de producciones A → B.
 *   I = Q alcanzables desde Σ → A o que aparecen con contexto (αβ ≠ λ).
 *   F = Q con una producción A → β donde β ∉ N.
 */
const CFG = require("../js/gramaticas-libres-contexto/cfg-grammar.js");
const CFGNongen = require("../js/gramaticas-libres-contexto/cfg-nongen.js");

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
  "Regla 1: no se conserva ninguna producción (todas contienen Q)",
  result6.rule1.length === 0,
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

const groupA = result6.rule2Groups.find(
  (group) => CFG.formatProduction(group.original) === "Σ → A"
);
check(
  "Σ → A genera Σ → [AA] | [AC] | [ABC]",
  groupA &&
    sameSet(texts(groupA.generated), [
      "Σ → [AA]",
      "Σ → [AC]",
      "Σ → [ABC]",
    ]),
  groupA ? format(texts(groupA.generated)) : "sin grupo"
);

const groupB = result6.rule2Groups.find(
  (group) => CFG.formatProduction(group.original) === "Σ → B"
);
check(
  "Σ → B genera Σ → [BC]",
  groupB && sameSet(texts(groupB.generated), ["Σ → [BC]"]),
  groupB ? format(texts(groupB.generated)) : "sin grupo"
);

const groupC = result6.rule2Groups.find(
  (group) => CFG.formatProduction(group.original) === "C → Aa"
);
check(
  "C → Aa genera las nueve combinaciones (3 caminos × 3 caminos)",
  groupC &&
    groupC.generated.length === 9 &&
    sameSet(texts(groupC.generated), [
      "[AC] → [AA]a",
      "[AC] → [AC]a",
      "[AC] → [ABC]a",
      "[ABC] → [AA]a",
      "[ABC] → [AC]a",
      "[ABC] → [ABC]a",
      "[BC] → [AA]a",
      "[BC] → [AC]a",
      "[BC] → [ABC]a",
    ]),
  groupC ? format(texts(groupC.generated)) : "sin grupo"
);

check(
  "A → b se reescribe como [AA] → b (A ∈ F)",
  result6.rule2Groups.some(
    (group) =>
      CFG.formatProduction(group.original) === "A → b" &&
      sameSet(texts(group.generated), ["[AA] → b"])
  )
);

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
check("Q = ∅", noUnitsResult.Q.length === 0);
check("I = ∅", noUnitsResult.I.length === 0);
check("F = ∅", noUnitsResult.F.length === 0);
check("No hay caminos", noUnitsResult.paths.length === 0);
check(
  "Regla 1 conserva las dos producciones",
  sameSet(texts(noUnitsResult.rule1), ["Σ → aA", "A → b"]),
  format(texts(noUnitsResult.rule1))
);
check(
  "El resultado es la misma gramática",
  noUnitsResult.resultText === "Σ → aA\nA → b",
  noUnitsResult.resultText
);
check(
  "Se avisa que no había producciones no generativas",
  noUnitsResult.warnings.some(
    (warning) =>
      warning.message.indexOf("no tiene producciones no generativas") !== -1
  ),
  format(noUnitsResult.warnings)
);

// ===================================================================
section("Regla 1: una producción sin símbolos de Q se conserva");

const keep = CFG.parse("Σ → A | T\nA → B\nB → a\nT → b");
const keepResult = CFGNongen.analyze(keep);

check("El análisis es válido", keepResult.ok === true, format(keepResult.errors));
check("Q = { A, B }", sameSet(keepResult.Q, ["A", "B"]), format(keepResult.Q));
check("I = { A }", sameSet(keepResult.I, ["A"]), format(keepResult.I));
check("F = { B }", sameSet(keepResult.F, ["B"]), format(keepResult.F));
check(
  "Regla 1 conserva Σ → T y T → b (no contienen símbolos de Q)",
  sameSet(texts(keepResult.rule1), ["Σ → T", "T → b"]),
  format(texts(keepResult.rule1))
);
check(
  "El resultado conserva las producciones sin Q y transforma el resto",
  keepResult.resultText === "Σ → T | [AB]\nT → b\n[AB] → a",
  keepResult.resultText
);

// ===================================================================
section("Producción de Σ que no es no generativa + una unitaria");

const mixed = CFG.parse("Σ → aA | B\nA → b\nB → A");
const mixedResult = CFGNongen.analyze(mixed);

check("El análisis es válido", mixedResult.ok === true);
check("Q = { A, B }", sameSet(mixedResult.Q, ["A", "B"]));
check("I = { A, B }", sameSet(mixedResult.I, ["A", "B"]));
check("F = { A }", sameSet(mixedResult.F, ["A"]));
check(
  "Caminos: [AA] y [BA]",
  sameSet(pathSymbols(mixedResult), ["[AA]", "[BA]"]),
  format(pathSymbols(mixedResult))
);
check(
  "Σ → aA se reescribe como Σ → a[AA]",
  mixedResult.rule2Groups.some(
    (group) =>
      CFG.formatProduction(group.original) === "Σ → aA" &&
      sameSet(texts(group.generated), ["Σ → a[AA]"])
  )
);
check(
  "Σ → B se reescribe como Σ → [BA]",
  mixedResult.rule2Groups.some(
    (group) =>
      CFG.formatProduction(group.original) === "Σ → B" &&
      sameSet(texts(group.generated), ["Σ → [BA]"])
  )
);
check(
  "A → b se reescribe con los dos caminos que terminan en A",
  mixedResult.resultText ===
    "Σ → a[AA] | [BA]\n[AA] → b\n[BA] → b",
  mixedResult.resultText
);

// ===================================================================
section("Producto cartesiano con dos no terminales de Q en el lado derecho");

const product = CFG.parse(`Σ → AB
A → C | a
B → D | b
C → a
D → b`);
const productResult = CFGNongen.analyze(product);

check("El análisis es válido", productResult.ok === true, format(productResult.errors));
check(
  "Q = { A, B, C, D }",
  sameSet(productResult.Q, ["A", "B", "C", "D"]),
  format(productResult.Q)
);
check(
  "I = { A, B }",
  sameSet(productResult.I, ["A", "B"]),
  format(productResult.I)
);
check(
  "F = { A, B, C, D }",
  sameSet(productResult.F, ["A", "B", "C", "D"]),
  format(productResult.F)
);
check(
  "Caminos: [AA], [AC], [BB] y [BD]",
  sameSet(pathSymbols(productResult), ["[AA]", "[AC]", "[BB]", "[BD]"]),
  format(pathSymbols(productResult))
);
check(
  "Σ → AB genera el producto cartesiano de los caminos",
  productResult.resultText ===
    "Σ → [AA][BB] | [AA][BD] | [AC][BB] | [AC][BD]\n" +
      "[AA] → a\n" +
      "[BB] → b\n" +
      "[AC] → a\n" +
      "[BD] → b",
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

const nested = CFG.parse("Σ → [AA]\n[AA] → B\nB → a");
const nestedResult = CFGNongen.analyze(nested);

check("Se detecta el conflicto de notación", nestedResult.ok === false);
check(
  "El error explica que un símbolo compuesto no puede contener corchetes",
  nestedResult.errors.length === 1 &&
    nestedResult.errors[0].message.indexOf("corchetes") !== -1,
  format(nestedResult.errors)
);
check(
  "Se conservan Q, I y F para la traza del error",
  sameSet(nestedResult.Q, ["[AA]", "B"]) &&
    sameSet(nestedResult.I, ["[AA]"]) &&
    sameSet(nestedResult.F, ["B"]),
  format({ Q: nestedResult.Q, I: nestedResult.I, F: nestedResult.F })
);

// ===================================================================
section("Gramática del usuario 1: T debe quedar como estado inicial");

const user1 = CFG.parse(`Σ → S
S → 0S | T1 | Y
T → X
X → 0S | Y | 1
Y → X`);
const user1Result = CFGNongen.analyze(user1);

check("El análisis es válido", user1Result.ok === true, format(user1Result.errors));
check(
  "Q = { S, T, X, Y }",
  sameSet(user1Result.Q, ["S", "T", "X", "Y"]),
  format(user1Result.Q)
);
check(
  "I = { S, T } (T aparece con contexto en S → T1)",
  sameSet(user1Result.I, ["S", "T"]),
  format(user1Result.I)
);
check(
  "F = { S, X }",
  sameSet(user1Result.F, ["S", "X"]),
  format(user1Result.F)
);
check(
  "Caminos: [SS], [SYX] y [TX]",
  sameSet(pathSymbols(user1Result), ["[SS]", "[SYX]", "[TX]"]),
  format(pathSymbols(user1Result))
);
check(
  "La gramática resultante es la esperada",
  user1Result.resultText ===
    "Σ → [SS] | [SYX]\n" +
      "[SS] → 0[SS] | 0[SYX] | [TX]1\n" +
      "[SYX] → 0[SS] | 0[SYX] | 1\n" +
      "[TX] → 0[SS] | 0[SYX] | 1",
  user1Result.resultText
);

// ===================================================================
section("Gramática del usuario 2: T → a se conserva y T no entra en Q");

const user2 = CFG.parse(`Σ → A | Y
A → B | BaT | b
B → C | aBa
C → A | Aa
T → a
Y → Y | 1 | Z
Z → AY`);
const user2Result = CFGNongen.analyze(user2);

check("El análisis es válido", user2Result.ok === true, format(user2Result.errors));
check(
  "Q = { A, B, C, Y, Z } (T no participa de producciones A → B)",
  sameSet(user2Result.Q, ["A", "B", "C", "Y", "Z"]),
  format(user2Result.Q)
);
check(
  "I = { A, B, Y }",
  sameSet(user2Result.I, ["A", "B", "Y"]),
  format(user2Result.I)
);
check(
  "F = { A, B, C, Y, Z } (T no es final)",
  sameSet(user2Result.F, ["A", "B", "C", "Y", "Z"]),
  format(user2Result.F)
);
check(
  "T no aparece en el autómata M(G)",
  user2Result.Q.indexOf("T") === -1 &&
    user2Result.I.indexOf("T") === -1 &&
    user2Result.F.indexOf("T") === -1
);
check(
  "Regla 1 conserva exactamente T → a",
  sameSet(texts(user2Result.rule1), ["T → a"]),
  format(texts(user2Result.rule1))
);
check(
  "No se genera ningún símbolo [TT]",
  pathSymbols(user2Result).indexOf("[TT]") === -1,
  format(pathSymbols(user2Result))
);
check(
  "La gramática resultante conserva T → a",
  user2Result.resultText.split("\n")[0] === "T → a",
  user2Result.resultText
);
check(
  "La gramática resultante incluye los caminos [BCA] y [YZ]",
  pathSymbols(user2Result).indexOf("[BCA]") !== -1 &&
    pathSymbols(user2Result).indexOf("[YZ]") !== -1,
  format(pathSymbols(user2Result))
);
check(
  "N del resultado incluye T pero no Z",
  user2Result.result.N.indexOf("T") !== -1 &&
    user2Result.result.N.indexOf("Z") === -1,
  format(user2Result.result.N)
);
check(
  "El resultado se vuelve a parsear",
  CFG.parse(user2Result.resultText).ok === true,
  format(CFG.parse(user2Result.resultText).errors)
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
