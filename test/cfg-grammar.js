/**
 * Tests del parser genérico de GLC (js/gramaticas-libres-contexto/cfg-grammar.js).
 */
const CFG = require("../js/gramaticas-libres-contexto/cfg-grammar.js");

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

function sameSet(actual, expected) {
  if (!actual || actual.length !== expected.length) return false;
  const set = new Set(actual);
  if (set.size !== expected.length) return false;
  return expected.every((value) => set.has(value));
}

function format(value) {
  return JSON.stringify(value);
}

function hasError(parsed, line, fragment) {
  return parsed.errors.some(
    (error) => error.line === line && error.message.indexOf(fragment) !== -1
  );
}

function productionTexts(parsed) {
  return parsed.P.map((production) => CFG.formatProduction(production));
}

// -------------------------------------------------------------------
section("Gramática de ejemplo (Ej. 5 de inútiles)");

const grammar = CFG.parse(`Σ → S
S → AB
S → aS
S → a
B → Sb
C → aC`);

check("ok = true", grammar.ok === true, format(grammar.errors));
check("sigma = Σ", grammar.sigma === "Σ");
check("Se leyeron 6 producciones", grammar.P.length === 6);
check(
  "No terminales: A, B, C, S",
  sameArray(grammar.N, ["A", "B", "C", "S"]),
  format(grammar.N)
);
check("Terminales: a, b", sameArray(grammar.T, ["a", "b"]), format(grammar.T));
check(
  "La primera producción es Σ → S",
  CFG.formatProduction(grammar.P[0]) === "Σ → S"
);
check(
  "La producción S → AB conserva los símbolos como strings",
  sameArray(grammar.P[1].rhs, ["A", "B"])
);
check(
  "El aviso de no terminal sin producciones menciona A",
  grammar.warnings.some((warning) => warning.message.indexOf("A") !== -1),
  format(grammar.warnings)
);

const serialized = CFG.format(grammar.P);
check(
  "format agrupa alternativas por lado izquierdo",
  serialized === "Σ → S\nS → AB | aS | a\nB → Sb\nC → aC",
  serialized
);

const reparsed = CFG.parse(serialized);
check("El texto de format se vuelve a parsear", reparsed.ok === true);
check(
  "El round-trip conserva las producciones",
  sameArray(productionTexts(reparsed), productionTexts(grammar)),
  format(productionTexts(reparsed))
);

// -------------------------------------------------------------------
section("Variantes de escritura");

const variants = CFG.parse(`Sigma -> S
S -> AB | a
A -> lambda
B -> ε`);

check("Sigma, ->, |, lambda y ε se aceptan", variants.ok === true, format(variants.errors));
check("sigma = Σ", variants.sigma === "Σ");
check("Se generaron 5 producciones", variants.P.length === 5);
check(
  "A → lambda queda como λ",
  variants.P.some(
    (production) =>
      production.lhs === "A" && production.rhs.length === 0
  )
);
check(
  "B → ε queda como λ",
  variants.P.some(
    (production) =>
      production.lhs === "B" && production.rhs.length === 0
  )
);

const withSpaces = CFG.parse("Σ → S\nS → A B | a S");
check("Los espacios entre símbolos se ignoran", withSpaces.ok === true);
check(
  "A B se lee como dos símbolos",
  sameArray(withSpaces.P[1].rhs, ["A", "B"])
);

// -------------------------------------------------------------------
section("Símbolos compuestos entre corchetes");

const bracketed = CFG.parse("Σ → [AA]\n[AA] → a[BC] | b\n[BC] → a");
check("Los no terminales [X…Y] se aceptan", bracketed.ok === true, format(bracketed.errors));
check(
  "N incluye [AA] y [BC] como símbolos únicos",
  sameSet(bracketed.N, ["[AA]", "[BC]"]),
  format(bracketed.N)
);
check(
  "a[BC] se tokeniza como a y [BC]",
  sameArray(bracketed.P[1].rhs, ["a", "[BC]"]),
  format(bracketed.P[1].rhs)
);
check(
  "format conserva la notación [X…Y]",
  CFG.format(bracketed.P) === "Σ → [AA]\n[AA] → a[BC] | b\n[BC] → a",
  CFG.format(bracketed.P)
);
const bracketedRoundTrip = CFG.parse(CFG.format(bracketed.P));
check(
  "El round-trip con corchetes conserva las producciones",
  bracketedRoundTrip.ok === true &&
    sameArray(productionTexts(bracketedRoundTrip), productionTexts(bracketed)),
  format(productionTexts(bracketedRoundTrip))
);

// -------------------------------------------------------------------
section("Errores con número de línea");

const noArrow = CFG.parse("Σ → S\nS AB");
check("Una línea sin flecha es inválida", noArrow.ok === false);
check(
  "El error está en la línea 2",
  hasError(noArrow, 2, "Falta la flecha"),
  format(noArrow.errors)
);

const badLhs = CFG.parse("a → A");
check("Un terminal como lado izquierdo es inválido", badLhs.ok === false);
check(
  "El error señala que falta un no terminal válido",
  hasError(badLhs, 1, "no es un no terminal válido"),
  format(badLhs.errors)
);

const empty = CFG.parse("   \n\n");
check("Una gramática vacía es inválida", empty.ok === false);
check(
  "El error de gramática vacía no tiene línea",
  empty.errors.some((error) => error.line === 0),
  format(empty.errors)
);

const startOnRight = CFG.parse("Σ → S\nS → Σa");
check("Σ en el lado derecho es inválido", startOnRight.ok === false);
check(
  "El error avisa que Σ no puede aparecer a la derecha",
  hasError(startOnRight, 2, "Σ no puede aparecer"),
  format(startOnRight.errors)
);

const lambdaInside = CFG.parse("Σ → S\nS → aλb");
check("λ dentro de una producción es inválido", lambdaInside.ok === false);
check(
  "El error explica que λ debe ser la única alternativa",
  hasError(lambdaInside, 2, "única alternativa"),
  format(lambdaInside.errors)
);

const twoArrows = CFG.parse("S -> A → B");
check("Dos flechas en una línea es inválido", twoArrows.ok === false);
check(
  "El error avisa que hay más de una flecha",
  hasError(twoArrows, 1, "más de una flecha"),
  format(twoArrows.errors)
);

const unmatchedBracket = CFG.parse("Σ → [AB");
check("Un corchete sin cerrar es inválido", unmatchedBracket.ok === false);
check(
  "El error avisa que falta el corchete de cierre",
  hasError(unmatchedBracket, 1, "corchete de cierre"),
  format(unmatchedBracket.errors)
);

const longLhs = CFG.parse("AB → C");
check("Un lado izquierdo de dos letras es inválido", longLhs.ok === false);
check(
  "El error pide un solo carácter",
  hasError(longLhs, 1, "un solo carácter"),
  format(longLhs.errors)
);

// -------------------------------------------------------------------
section("Duplicados y avisos");

const duplicated = CFG.parse("Σ → S\nS → a\nS → a");
check("La gramática con duplicados sigue siendo válida", duplicated.ok === true);
check("El duplicado no se guarda dos veces", duplicated.P.length === 2);
check(
  "Se avisa del duplicado con su línea",
  duplicated.warnings.some(
    (warning) => warning.line === 3 && warning.message.indexOf("repetida") !== -1
  ),
  format(duplicated.warnings)
);

const noStart = CFG.parse("S → a");
check("Una gramática sin Σ es válida", noStart.ok === true);
check(
  "Se avisa que no hay producciones para Σ",
  noStart.warnings.some((warning) => warning.message.indexOf("Σ") !== -1),
  format(noStart.warnings)
);

// -------------------------------------------------------------------
section("formatProduction y formatRhs");

check(
  "formatProduction usa → y λ",
  CFG.formatProduction({ lhs: "A", rhs: [] }) === "A → λ"
);
check(
  "formatRhs concatena los símbolos",
  CFG.formatRhs(["a", "B", "c"]) === "aBc"
);
check(
  "format de una lista vacía es cadena vacía",
  CFG.format([]) === ""
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
