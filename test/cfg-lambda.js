/**
 * Tests de eliminación de producciones λ (js/gramaticas-libres-contexto/cfg-lambda.js).
 *
 * Dorados del apunte (Ej. 8 y Ej. 9) y del ejemplo Gp con S→S.
 */
const CFG = require("../js/gramaticas-libres-contexto/cfg-grammar.js");
const CFGLambda = require("../js/gramaticas-libres-contexto/cfg-lambda.js");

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

function alternatives(result, lhs) {
  return result.result.P.filter((production) => production.lhs === lhs).map(
    (production) => CFG.formatRhs(production.rhs)
  );
}

function findExpansion(result, text) {
  return result.expansions.find(
    (expansion) => CFG.formatProduction(expansion.original) === text
  );
}

// ===================================================================
section("Apunte, Ej. 8: Σ→ABb|ABC; A→aA|λ; B→bB|λ; C→abC|AB");

const grammar8 = CFG.parse(`Σ → ABb | ABC
A → aA | λ
B → bB | λ
C → abC | AB`);
const result8 = CFGLambda.analyze(grammar8);

check("El análisis es válido", result8.ok === true, format(result8.errors));
check(
  "ANUL = { A, B, C, Σ }",
  sameSet(result8.ANUL, ["A", "B", "C", "Σ"]),
  format(result8.ANUL)
);

const anul8 = result8.anulIterations;
check("Hay cuatro iteraciones de ANUL", anul8.length === 4);
check(
  "ANUL1 = { A, B }",
  sameSet(anul8[0].symbols, ["A", "B"]),
  format(anul8[0].symbols)
);
check(
  "ANUL1 se justifica con A→λ y B→λ",
  sameSet(
    anul8[0].newSymbols.map((entry) => CFG.formatProduction(entry.production)),
    ["A → λ", "B → λ"]
  )
);
check(
  "ANUL2 agrega C con C→AB",
  sameSet(anul8[1].symbols, ["A", "B", "C"]) &&
    anul8[1].newSymbols.length === 1 &&
    anul8[1].newSymbols[0].symbol === "C" &&
    CFG.formatProduction(anul8[1].newSymbols[0].production) === "C → AB"
);
check(
  "ANUL3 agrega Σ con Σ→ABC",
  sameSet(anul8[2].symbols, ["A", "B", "C", "Σ"]) &&
    anul8[2].newSymbols.length === 1 &&
    anul8[2].newSymbols[0].symbol === "Σ" &&
    CFG.formatProduction(anul8[2].newSymbols[0].production) === "Σ → ABC"
);
check("ANUL4 confirma el punto fijo", anul8[3].stable === true);

check(
  "Las justificaciones registran iteración y producción",
  result8.justifications.length === 4 &&
    result8.justifications.some(
      (entry) =>
        entry.symbol === "C" &&
        entry.iteration === 2 &&
        CFG.formatProduction(entry.production) === "C → AB"
    )
);

check(
  "La gramática resultante coincide con el apunte",
  result8.resultText ===
    "Σ → ABb | Ab | Bb | b | ABC | AB | AC | BC | A | B | C | λ\n" +
      "A → aA | a\n" +
      "B → bB | b\n" +
      "C → abC | ab | AB | A | B",
  result8.resultText
);
check(
  "Σ → λ se agregó porque Σ ∈ ANUL",
  alternatives(result8, "Σ").indexOf("λ") !== -1
);
check(
  "A → λ y B → λ no están en el resultado",
  alternatives(result8, "A").indexOf("λ") === -1 &&
    alternatives(result8, "B").indexOf("λ") === -1
);
check(
  "C conserva las producciones unitarias C→A y C→B",
  alternatives(result8, "C").indexOf("A") !== -1 &&
    alternatives(result8, "C").indexOf("B") !== -1
);
check("Se avisa que puede haber no generativas", result8.hasUnit === true);
check(
  "El aviso menciona el paso 3",
  result8.warning !== null && result8.warning.indexOf("paso 3") !== -1,
  result8.warning
);

const lambdaExpansion = findExpansion(result8, "A → λ");
check(
  "La expansión de A→λ sólo tiene la variante λ eliminada",
  lambdaExpansion &&
    lambdaExpansion.variants.length === 1 &&
    lambdaExpansion.variants[0].removed === true
);

const abExpansion = findExpansion(result8, "Σ → ABb");
check(
  "Σ→ABb genera ABb, Ab, Bb y b",
  abExpansion &&
    sameSet(
      abExpansion.variants.map((variant) => CFG.formatRhs(variant.rhs)),
      ["ABb", "Ab", "Bb", "b"]
    ),
  abExpansion
    ? format(abExpansion.variants.map((variant) => CFG.formatRhs(variant.rhs)))
    : "sin expansión"
);
check(
  "Las variantes se ordenan por longitud y luego alfabéticamente",
  abExpansion &&
    abExpansion.variants.map((variant) => CFG.formatRhs(variant.rhs)).join(",") ===
      "ABb,Ab,Bb,b",
  abExpansion
    ? abExpansion.variants.map((variant) => CFG.formatRhs(variant.rhs)).join(",")
    : "sin expansión"
);

// ===================================================================
section("Apunte, Ej. 9: Σ→AB|ACA|ab; A→aAa|B|CD; B→bB|bA; C→cC|λ; D→aDc|CC|ABb");

const grammar9 = CFG.parse(`Σ → AB | ACA | ab
A → aAa | B | CD
B → bB | bA
C → cC | λ
D → aDc | CC | ABb`);
const result9 = CFGLambda.analyze(grammar9);

check("El análisis es válido", result9.ok === true, format(result9.errors));
check(
  "ANUL = { C, D, A, Σ }",
  sameSet(result9.ANUL, ["C", "D", "A", "Σ"]),
  format(result9.ANUL)
);
check(
  "Σ conserva AB, ACA, ab y agrega B, CA, AA, AC, A, C, λ",
  sameSet(alternatives(result9, "Σ"), [
    "AB",
    "ACA",
    "ab",
    "B",
    "CA",
    "AA",
    "AC",
    "A",
    "C",
    "λ",
  ]),
  format(alternatives(result9, "Σ"))
);
check(
  "A conserva aAa, B, CD y agrega aa, C, D",
  sameSet(alternatives(result9, "A"), ["aAa", "B", "CD", "aa", "C", "D"]),
  format(alternatives(result9, "A"))
);
check(
  "B conserva bB, bA y agrega b",
  sameSet(alternatives(result9, "B"), ["bB", "bA", "b"]),
  format(alternatives(result9, "B"))
);
check(
  "C conserva cC y agrega c, sin λ",
  sameSet(alternatives(result9, "C"), ["cC", "c"]),
  format(alternatives(result9, "C"))
);
check(
  "D conserva aDc, CC, ABb y agrega ac, C, Bb",
  sameSet(alternatives(result9, "D"), [
    "aDc",
    "CC",
    "ABb",
    "ac",
    "C",
    "Bb",
  ]),
  format(alternatives(result9, "D"))
);

// ===================================================================
section("Ejemplo Gp: Σ→S; S→(S)|SS|λ (conserva S→S)");

const grammarP = CFG.parse("Σ → S\nS → (S) | SS | λ");
const resultP = CFGLambda.analyze(grammarP);

check("ANUL = { S, Σ }", sameSet(resultP.ANUL, ["S", "Σ"]), format(resultP.ANUL));
check(
  "La gramática resultante coincide con el ejemplo",
  resultP.resultText === "Σ → S | λ\nS → (S) | () | SS | S",
  resultP.resultText
);
check(
  "S → S se conserva (no se elimina acá)",
  alternatives(resultP, "S").indexOf("S") !== -1
);
check("Se avisa que hay que aplicar el paso 3", resultP.hasUnit === true);
check(
  "El aviso menciona producciones no generativas",
  resultP.warning.indexOf("no generativas") !== -1
);

// ===================================================================
section("Caso borde: gramática sin no terminales anulables");

const noAnul = CFG.parse("Σ → S\nS → a");
const noAnulResult = CFGLambda.analyze(noAnul);

check("ANUL = ∅", noAnulResult.ANUL.length === 0);
check(
  "Sólo se muestra ANUL1 = ∅",
  noAnulResult.anulIterations.length === 1 &&
    noAnulResult.anulIterations[0].stable === true
);
check(
  "La gramática no cambia",
  noAnulResult.resultText === "Σ → S\nS → a",
  noAnulResult.resultText
);
check("No se agrega Σ → λ", alternatives(noAnulResult, "Σ").indexOf("λ") === -1);
check("No hay aviso de no generativas", noAnulResult.warning === null);
check("No hay producciones unitarias problemáticas", noAnulResult.hasUnit === false);

// ===================================================================
section("Caso borde: Σ → λ ya presente");

const startLambda = CFG.parse("Σ → S | λ\nS → a");
const startLambdaResult = CFGLambda.analyze(startLambda);

check("ANUL = { Σ }", sameSet(startLambdaResult.ANUL, ["Σ"]));
check(
  "Σ → λ se conserva",
  alternatives(startLambdaResult, "Σ").indexOf("λ") !== -1
);
check(
  "La gramática resultante es Σ→S|λ; S→a",
  startLambdaResult.resultText === "Σ → S | λ\nS → a",
  startLambdaResult.resultText
);

// ===================================================================
section("Duplicados generados por la expansión");

const duplicated = CFG.parse("Σ → AB | A | B\nA → λ\nB → λ");
const duplicatedResult = CFGLambda.analyze(duplicated);

check(
  "La gramática final no repite producciones",
  duplicatedResult.resultText === "Σ → AB | A | B | λ",
  duplicatedResult.resultText
);
const keys = duplicatedResult.result.P.map(
  (production) => production.lhs + ":" + production.rhs.join("")
);
check(
  "No hay claves repetidas en P",
  new Set(keys).size === keys.length,
  format(keys)
);
check(
  "Las variantes duplicadas se marcan",
  duplicatedResult.expansions.some((expansion) =>
    expansion.variants.some((variant) => variant.duplicate === true)
  )
);

// ===================================================================
section("Caso borde: demasiadas combinaciones");

const tooMany = CFG.parse(
  "Σ → S\nS → AAAAAAAAAAAAAAA\nA → λ"
);
const tooManyResult = CFGLambda.analyze(tooMany);

check("La gramática se rechaza por seguridad", tooManyResult.ok === false);
check(
  "El error menciona demasiados símbolos anulables",
  tooManyResult.errors.length === 1 &&
    tooManyResult.errors[0].message.indexOf("demasiados") !== -1,
  format(tooManyResult.errors)
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
