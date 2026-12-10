/**
 * Tests de eliminación de producciones inútiles (js/gramaticas-libres-contexto/cfg-useless.js).
 *
 * Dorados del apunte (Ej. 5) y del parcial 2016 toma 2. El segundo caso
 * está transcripto de una foto, por eso queda marcado como
 * "verificar transcripción".
 */
const CFG = require("../js/gramaticas-libres-contexto/cfg-grammar.js");
const CFGUseless = require("../js/gramaticas-libres-contexto/cfg-useless.js");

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

function iterationTexts(result, iteration) {
  return iteration.productionIds.map((id) =>
    CFG.formatProduction(result.productions[id])
  );
}

function findByText(result, text) {
  return result.productions.find(
    (production) => CFG.formatProduction(production) === text
  );
}

// ===================================================================
section("Apunte, Ej. 5: Σ→S; S→AB; S→aS; S→a; B→Sb; C→aC");

const grammar5 = CFG.parse(`Σ → S
S → AB
S → aS
S → a
B → Sb
C → aC`);
const result5 = CFGUseless.analyze(grammar5);

check("El análisis es válido", result5.ok === true);
check("L(G) no es vacío", result5.emptyLanguage === false);

const t5 = result5.tIterations;
check("Hay tres iteraciones de marcado T (la última estable)", t5.length === 3);
check(
  "T1 = { S → a }",
  sameSet(iterationTexts(result5, t5[0]), ["S → a"]),
  format(iterationTexts(result5, t5[0]))
);
check(
  "N1 = { S }",
  sameSet(t5[0].nonterminals, ["S"]),
  format(t5[0].nonterminals)
);
check(
  "T2 = P1 ∪ { Σ→S, S→aS, B→Sb }",
  sameSet(iterationTexts(result5, t5[1]), [
    "Σ → S",
    "S → aS",
    "S → a",
    "B → Sb",
  ]),
  format(iterationTexts(result5, t5[1]))
);
check(
  "N2 = { Σ, S, B }",
  sameSet(t5[1].nonterminals, ["Σ", "S", "B"]),
  format(t5[1].nonterminals)
);
check("T3 = T2 y es estable", t5[2].stable === true);
check(
  "T3 tiene las mismas producciones que T2",
  sameSet(iterationTexts(result5, t5[2]), iterationTexts(result5, t5[1]))
);

const s5 = result5.sigmaIterations;
check("Hay dos iteraciones de marcado Σ (la última estable)", s5.length === 2);
check(
  "Σ1 = { Σ → S }",
  sameSet(iterationTexts(result5, s5[0]), ["Σ → S"]),
  format(iterationTexts(result5, s5[0]))
);
check("M1 = { S }", sameSet(s5[0].nonterminals, ["S"]), format(s5[0].nonterminals));
check(
  "Σ2 = Σ1 ∪ { S→aS, S→a }",
  sameSet(iterationTexts(result5, s5[1]), ["Σ → S", "S → aS", "S → a"]),
  format(iterationTexts(result5, s5[1]))
);
check("M2 = { S }", sameSet(s5[1].nonterminals, ["S"]), format(s5[1].nonterminals));
check("Σ2 es estable", s5[1].stable === true);

check(
  "P_T = { Σ→S, S→aS, S→a, B→Sb }",
  sameSet(
    result5.PT.map((id) => CFG.formatProduction(result5.productions[id])),
    ["Σ → S", "S → aS", "S → a", "B → Sb"]
  )
);
check(
  "N_T = { Σ, S, B }",
  sameSet(result5.NT, ["Σ", "S", "B"]),
  format(result5.NT)
);
check(
  "P_Σ = { Σ→S, S→aS, S→a }",
  sameSet(
    result5.Q.map((id) => CFG.formatProduction(result5.productions[id])),
    ["Σ → S", "S → aS", "S → a"]
  )
);

check(
  "Producciones útiles",
  sameSet(texts(result5.useful), ["Σ → S", "S → aS", "S → a"]),
  format(texts(result5.useful))
);
check(
  "Producciones inútiles",
  sameSet(texts(result5.useless), ["S → AB", "B → Sb", "C → aC"]),
  format(texts(result5.useless))
);
check(
  "La gramática resultante es Σ→S; S→aS|a",
  result5.resultText === "Σ → S\nS → aS | a",
  result5.resultText
);

check(
  "S → a se marcó en T1 y en Σ2",
  findByText(result5, "S → a").tLabel === "T1" &&
    findByText(result5, "S → a").sigmaLabel === "Σ2"
);
check(
  "Σ → S se marcó en T2 y en Σ1",
  findByText(result5, "Σ → S").tLabel === "T2" &&
    findByText(result5, "Σ → S").sigmaLabel === "Σ1"
);
check(
  "S → AB nunca se marcó",
  findByText(result5, "S → AB").tLabel === null &&
    findByText(result5, "S → AB").sigmaLabel === null
);
check(
  "C → aC nunca se marcó",
  findByText(result5, "C → aC").tLabel === null &&
    findByText(result5, "C → aC").sigmaLabel === null
);

// ===================================================================
section("Parcial 2016 toma 2 (verificar transcripción)");

const grammar2016 = CFG.parse(`Σ → S
S → aGYZ
S → XS
S → X
X → XbX
X → YY
Y → bYY
Y → a
Y → ZZ
Z → aZW
Z → ZbZ
W → bWW
W → XaZ
G → a
G → Ga`);
const result2016 = CFGUseless.analyze(grammar2016);

check("El análisis es válido", result2016.ok === true);
check("L(G) no es vacío", result2016.emptyLanguage === false);

const t16 = result2016.tIterations;
check(
  "T1 = { Y→a, G→a }",
  sameSet(iterationTexts(result2016, t16[0]), ["Y → a", "G → a"]),
  format(iterationTexts(result2016, t16[0]))
);
check(
  "N1 = { Y, G }",
  sameSet(t16[0].nonterminals, ["Y", "G"]),
  format(t16[0].nonterminals)
);
check(
  "T2 agrega { Y→bYY, G→Ga, X→YY }",
  sameSet(iterationTexts(result2016, t16[1]), [
    "Y → a",
    "G → a",
    "Y → bYY",
    "G → Ga",
    "X → YY",
  ]),
  format(iterationTexts(result2016, t16[1]))
);
check(
  "N2 = { Y, G, X }",
  sameSet(t16[1].nonterminals, ["Y", "G", "X"]),
  format(t16[1].nonterminals)
);
check(
  "T3 agrega { S→X, X→XbX }",
  sameSet(iterationTexts(result2016, t16[2]), [
    "Y → a",
    "G → a",
    "Y → bYY",
    "G → Ga",
    "X → YY",
    "S → X",
    "X → XbX",
  ]),
  format(iterationTexts(result2016, t16[2]))
);
check(
  "N3 = { Y, G, X, S }",
  sameSet(t16[2].nonterminals, ["Y", "G", "X", "S"]),
  format(t16[2].nonterminals)
);
check(
  "T4 agrega { Σ→S, S→XS }",
  sameSet(iterationTexts(result2016, t16[3]), [
    "Y → a",
    "G → a",
    "Y → bYY",
    "G → Ga",
    "X → YY",
    "S → X",
    "X → XbX",
    "Σ → S",
    "S → XS",
  ]),
  format(iterationTexts(result2016, t16[3]))
);
check(
  "N4 = { Y, G, X, S, Σ }",
  sameSet(t16[3].nonterminals, ["Y", "G", "X", "S", "Σ"]),
  format(t16[3].nonterminals)
);
check("T5 confirma el punto fijo", t16[4].stable === true);

const s16 = result2016.sigmaIterations;
check(
  "Σ1 = { Σ → S }",
  sameSet(iterationTexts(result2016, s16[0]), ["Σ → S"])
);
check("M1 = { S }", sameSet(s16[0].nonterminals, ["S"]));
check(
  "Σ2 agrega { S→XS, S→X }",
  sameSet(iterationTexts(result2016, s16[1]), ["Σ → S", "S → XS", "S → X"])
);
check("M2 = { S, X }", sameSet(s16[1].nonterminals, ["S", "X"]));
check(
  "Σ3 agrega { X→XbX, X→YY }",
  sameSet(iterationTexts(result2016, s16[2]), [
    "Σ → S",
    "S → XS",
    "S → X",
    "X → XbX",
    "X → YY",
  ])
);
check("M3 = { S, X, Y }", sameSet(s16[2].nonterminals, ["S", "X", "Y"]));
check(
  "Σ4 agrega { Y→bYY, Y→a }",
  sameSet(iterationTexts(result2016, s16[3]), [
    "Σ → S",
    "S → XS",
    "S → X",
    "X → XbX",
    "X → YY",
    "Y → bYY",
    "Y → a",
  ])
);
check("M4 = M3", sameSet(s16[3].nonterminals, ["S", "X", "Y"]));

check(
  "Las 7 producciones útiles",
  sameSet(texts(result2016.useful), [
    "Σ → S",
    "S → XS",
    "S → X",
    "X → XbX",
    "X → YY",
    "Y → bYY",
    "Y → a",
  ]),
  format(texts(result2016.useful))
);
check(
  "Las 8 producciones inútiles",
  sameSet(texts(result2016.useless), [
    "S → aGYZ",
    "Y → ZZ",
    "Z → aZW",
    "Z → ZbZ",
    "W → bWW",
    "W → XaZ",
    "G → a",
    "G → Ga",
  ]),
  format(texts(result2016.useless))
);

// ===================================================================
section("Caso borde: Σ ∉ N_T (lenguaje vacío)");

const emptyGrammar = CFG.parse("Σ → AB\nA → a");
const emptyResult = CFGUseless.analyze(emptyGrammar);

check("Se detecta L(G) = ∅", emptyResult.emptyLanguage === true);
check("N_T no contiene Σ", emptyResult.NT.indexOf("Σ") === -1);
check("No hay producciones útiles", emptyResult.useful.length === 0);
check(
  "Todas las producciones son inútiles",
  emptyResult.useless.length === emptyGrammar.P.length
);
check("La gramática resultante está vacía", emptyResult.resultText === "");
check("El resultado no tiene producciones", emptyResult.result.P.length === 0);
check(
  "El marcado Σ queda vacío",
  emptyResult.Q.length === 0 && emptyResult.sigmaIterations[0].stable === true
);

// ===================================================================
section("Caso borde: gramática sin producciones inútiles");

const clean = CFG.parse("Σ → S\nS → a");
const cleanResult = CFGUseless.analyze(clean);

check("L(G) no es vacío", cleanResult.emptyLanguage === false);
check(
  "Todas las producciones son útiles",
  cleanResult.useful.length === 2 && cleanResult.useless.length === 0,
  format(texts(cleanResult.useless))
);
check(
  "La gramática resultante conserva ambas producciones",
  cleanResult.resultText === "Σ → S\nS → a",
  cleanResult.resultText
);

// ===================================================================
section("Caso borde: gramática sin producciones para Σ");

const noStart = CFG.parse("S → a");
const noStartResult = CFGUseless.analyze(noStart);

check("L(G) = ∅ porque Σ no es generable", noStartResult.emptyLanguage === true);
check("La producción S→a queda inútil", noStartResult.useful.length === 0);
check("La gramática resultante está vacía", noStartResult.resultText === "");

// ===================================================================
section("Caso borde: gramática con una sola producción terminal");

const single = CFG.parse("Σ → a");
const singleResult = CFGUseless.analyze(single);

check("Σ → a es útil", singleResult.emptyLanguage === false);
check(
  "El resultado conserva Σ → a",
  singleResult.resultText === "Σ → a",
  singleResult.resultText
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
