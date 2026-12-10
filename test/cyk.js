/**
 * Tests del núcleo CYK (js/algoritmo-cyk/cyk.js) con el caso de oro del anexo de SSL3:
 * gramática de paréntesis en FNC y ω = (())().
 */
const { run } = require("../js/algoritmo-cyk/cyk.js");
const { parseGrammar } = require("../js/algoritmo-cyk/cyk-grammar.js");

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
function sameArray(actual, expected) {
  if (!actual || actual.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (actual[i] !== expected[i]) return false;
  }
  return true;
}
function format(value) {
  return JSON.stringify(value);
}

const GRAMMAR_TEXT = `Σ → S
S → SS | XY | XZ
Y → SZ
X → (
Z → )`;

// -------------------------------------------------------------------
section("Gramática de ejemplo: parseo y validación");

const grammar = parseGrammar(GRAMMAR_TEXT);
check("La gramática de paréntesis es válida", grammar.ok, format(grammar.errors));
check("El símbolo inicial es S (Σ → S)", sameArray(grammar.startSymbols, ["S"]));
check("No hay producción Σ → λ", grammar.hasLambda === false);
check(
  "No hay avisos inesperados",
  grammar.warnings.length === 0,
  format(grammar.warnings)
);

// -------------------------------------------------------------------
section("Caso de oro: ω = (())()");

const result = run(grammar, "(())()");
check("n = 6", result.n === 6);
check("ω ∈ L(G)", result.accepted === true);
check("La cadena se acepta por S", sameArray(result.acceptingSymbols, ["S"]));

const expectedTable = [
  [["X"], [], [], ["S"], [], ["S"]],
  [["X"], ["S"], ["Y"], [], []],
  [["Z"], [], [], []],
  [["Z"], [], []],
  [["X"], ["S"]],
  [["Z"]],
];

let tableOk = true;
let tableDetail = "";
for (let i = 1; i <= result.n; i++) {
  for (let j = 1; j <= result.n - i + 1; j++) {
    if (!sameArray(result.table[i][j], expectedTable[i - 1][j - 1])) {
      tableOk = false;
      tableDetail +=
        `t[${i}][${j}] = ${format(result.table[i][j])}, esperado ${format(expectedTable[i - 1][j - 1])}; `;
    }
  }
}
check("La tabla triangular coincide celda por celda", tableOk, tableDetail);

check("t[1][6] = {S}", sameArray(result.table[1][6], ["S"]));
check("t[1][2] = ∅", sameArray(result.table[1][2], []));
check("t[2][3] = {Y}", sameArray(result.table[2][3], ["Y"]));

// -------------------------------------------------------------------
section("Traza por celda");

const baseTrace = result.trace[1][1];
check("t[1][1] tiene traza", baseTrace !== undefined);
check("El substring de t[1][1] es '('", baseTrace.substring === "(");
check(
  "La traza base muestra X → (",
  baseTrace.entries.length === 1 &&
    baseTrace.entries[0].symbol === "X" &&
    baseTrace.entries[0].kind === "terminal" &&
    baseTrace.entries[0].terminal === "("
);

const splitTrace = result.trace[1][4];
const sEntry = splitTrace.entries.find((entry) => entry.symbol === "S");
check("t[1][4] contiene S en la traza", sEntry !== undefined);
check(
  "S en t[1][4] se justifica con k = 1 y (X, Y)",
  sEntry &&
    sEntry.kind === "split" &&
    sEntry.derivations.some(
      (derivation) => derivation.k === 1 && derivation.B === "X" && derivation.C === "Y"
    )
);
check("El substring de t[1][4] es '(())'", splitTrace.substring === "(())");

// -------------------------------------------------------------------
section("Rechazos");

["(()", ")(", "())("].forEach((input) => {
  const rejected = run(grammar, input);
  check(`"${input}" es rechazado`, rejected.accepted === false);
});

// -------------------------------------------------------------------
section("Cadena vacía (n = 0)");

const withLambda = parseGrammar("Σ → λ\nS → a");
const emptyAccepted = run(withLambda, "");
check("Con Σ → λ, λ se acepta", emptyAccepted.accepted === true);
check("n = 0 no tiene tabla", emptyAccepted.n === 0 && emptyAccepted.table.length === 0);

const withoutLambda = parseGrammar("Σ → S\nS → a");
const emptyRejected = run(withoutLambda, "");
check("Sin Σ → λ, λ se rechaza", emptyRejected.accepted === false);

// -------------------------------------------------------------------
section("No terminal sin producciones: no rompe");

const missing = parseGrammar("Σ → S\nS → AB");
check("La gramática sigue siendo válida", missing.ok === true, format(missing.errors));
check(
  "Se avisa que A no tiene producciones",
  missing.warnings.some((warning) => warning.message.indexOf("A") !== -1)
);
let missingThrew = false;
let missingResult = null;
try {
  missingResult = run(missing, "ab");
} catch (error) {
  missingThrew = true;
}
check("Correr CYK con un no terminal sin producciones no lanza excepción", !missingThrew);
check("La cadena se rechaza", missingResult && missingResult.accepted === false);
check(
  "La tabla se calculó igual (todas las celdas vacías)",
  missingResult &&
    sameArray(missingResult.table[1][1], []) &&
    sameArray(missingResult.table[1][2], [])
);

// -------------------------------------------------------------------
section("Producción fuera de FNC");

const invalid = parseGrammar("Σ → S\nS → AB C");
check("La gramática inválida se detecta", invalid.ok === false);
check(
  "El error indica la línea 2 y menciona FNC",
  invalid.errors.some(
    (error) => error.line === 2 && error.message.indexOf("FNC") !== -1
  ),
  format(invalid.errors)
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
