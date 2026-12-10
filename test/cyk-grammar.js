/**
 * Tests del parser/validador de gramáticas en FNC (js/algoritmo-cyk/cyk-grammar.js).
 */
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
function hasError(parsed, line, fragment) {
  return parsed.errors.some(
    (error) => error.line === line && error.message.indexOf(fragment) !== -1
  );
}

// -------------------------------------------------------------------
section("Gramática de paréntesis válida");

const parentheses = parseGrammar(`Σ → S
S → SS | XY | XZ
Y → SZ
X → (
Z → )`);

check("ok = true", parentheses.ok === true, format(parentheses.errors));
check("startSymbols = [S]", sameArray(parentheses.startSymbols, ["S"]));
check("hasLambda = false", parentheses.hasLambda === false);
check(
  "No terminales detectados: S, X, Y, Z",
  sameArray(parentheses.nonterminals, ["S", "X", "Y", "Z"]),
  format(parentheses.nonterminals)
);
check(
  "Terminales detectados: ( y )",
  sameArray(parentheses.terminals, ["(", ")"]),
  format(parentheses.terminals)
);
check("Se generaron 7 producciones", parentheses.productions.length === 7);
check(
  "La producción S → SS se clasifica como pair",
  parentheses.productions.some(
    (production) =>
      production.lhs === "S" &&
      production.kind === "pair" &&
      sameArray(production.rhs, ["S", "S"])
  )
);
check(
  "La producción X → ( se clasifica como terminal",
  parentheses.productions.some(
    (production) =>
      production.lhs === "X" &&
      production.kind === "terminal" &&
      sameArray(production.rhs, ["("])
  )
);
check(
  "La producción Σ → S se clasifica como start",
  parentheses.productions.some(
    (production) =>
      production.lhs === "Σ" &&
      production.kind === "start" &&
      sameArray(production.rhs, ["S"])
  )
);

// -------------------------------------------------------------------
section("Variantes de escritura: Sigma, ->, | y espacios");

const variants = parseGrammar("Sigma -> S\nS -> SS | a\nA -> b");
check("Sigma y -> se aceptan", variants.ok === true, format(variants.errors));
check("startSymbols = [S]", sameArray(variants.startSymbols, ["S"]));
check(
  "Las alternativas con | se separan",
  variants.productions.filter((production) => production.lhs === "S").length === 2
);
check(
  "Los espacios entre símbolos son opcionales (S S equivale a SS)",
  parseGrammar("Σ -> S\nS -> S S").ok === true
);

// -------------------------------------------------------------------
section("Cadena vacía: λ, lambda y ε");

["λ", "lambda", "ε", "LAMBDA"].forEach((token) => {
  const parsed = parseGrammar("Σ → " + token);
  check(
    `Σ → ${token} se reconoce como λ`,
    parsed.ok === true && parsed.hasLambda === true,
    format(parsed.errors)
  );
});

const lambdaAndStart = parseGrammar("Σ → S | λ\nS → a");
check("Σ → S | λ es válido", lambdaAndStart.ok === true, format(lambdaAndStart.errors));
check("startSymbols = [S] y hasLambda = true",
  sameArray(lambdaAndStart.startSymbols, ["S"]) && lambdaAndStart.hasLambda === true);

// -------------------------------------------------------------------
section("Errores de FNC con línea y motivo");

const tooLong = parseGrammar("Σ → S\nS → AB C");
check("S → AB C es inválida", tooLong.ok === false);
check(
  "El error está en la línea 2 y menciona FNC",
  hasError(tooLong, 2, "FNC"),
  format(tooLong.errors)
);
check(
  "El mensaje explica que hay más de dos símbolos",
  hasError(tooLong, 2, "máximo es 2"),
  format(tooLong.errors)
);

const terminalPair = parseGrammar("Σ → S\nS → aS");
check("S → aS es inválida", terminalPair.ok === false);
check(
  "El error indica que B y C deben ser no terminales",
  hasError(terminalPair, 2, "no terminales"),
  format(terminalPair.errors)
);

const nonStartLambda = parseGrammar("Σ → S\nS → λ");
check("S → λ es inválida", nonStartLambda.ok === false);
check(
  "El error indica que solo Σ puede producir λ",
  hasError(nonStartLambda, 2, "solo Σ"),
  format(nonStartLambda.errors)
);

const unit = parseGrammar("Σ → S\nS → T");
check("S → T es inválida", unit.ok === false);
check(
  "El error menciona las producciones unitarias",
  hasError(unit, 2, "unitarias"),
  format(unit.errors)
);

const badStart = parseGrammar("Σ → AB");
check("Σ → AB es inválida", badStart.ok === false);
check(
  "El error explica qué puede producir Σ",
  hasError(badStart, 1, "Σ solo puede producir"),
  format(badStart.errors)
);

const badLhs = parseGrammar("a → A");
check("Un terminal como lado izquierdo es inválido", badLhs.ok === false);
check(
  "El error señala que falta un no terminal válido",
  hasError(badLhs, 1, "no es un no terminal válido"),
  format(badLhs.errors)
);

const noArrow = parseGrammar("S A");
check("Una línea sin flecha es inválida", noArrow.ok === false);
check(
  "El error avisa que falta la flecha",
  hasError(noArrow, 1, "Falta la flecha"),
  format(noArrow.errors)
);

const twoArrows = parseGrammar("S -> A → B");
check("Dos flechas en una línea es inválido", twoArrows.ok === false);
check(
  "El error avisa que hay más de una flecha",
  hasError(twoArrows, 1, "más de una flecha"),
  format(twoArrows.errors)
);

// -------------------------------------------------------------------
section("Avisos que no bloquean");

const missingProductions = parseGrammar("Σ → S\nS → AB");
check("Una gramática con no terminales sin producciones sigue siendo válida",
  missingProductions.ok === true, format(missingProductions.errors));
check(
  "Se avisa que A no tiene producciones",
  missingProductions.warnings.some((warning) => warning.message.indexOf("A") !== -1),
  format(missingProductions.warnings)
);

const noStart = parseGrammar("S → a");
check("Una gramática sin Σ es válida", noStart.ok === true);
check(
  "Se avisa que no hay producciones para Σ",
  noStart.warnings.some((warning) => warning.message.indexOf("Σ") !== -1),
  format(noStart.warnings)
);

const emptyGrammar = parseGrammar("   \n\n");
check("Una gramática vacía es un error", emptyGrammar.ok === false);
check(
  "El error de gramática vacía no tiene línea",
  emptyGrammar.errors.some((error) => error.line === 0),
  format(emptyGrammar.errors)
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
