/**
 * Tests del módulo de gramáticas regulares (js/gramaticas-regulares/gr-linear.js).
 *
 * Casos de oro:
 *   - Ejemplo 14 del apunte (L = a*b*), conversión en ambos sentidos.
 *   - Ejemplo 4 de la Unidad II (L = (10)*1).
 *   - Ejemplo 6 de la Unidad II (L = 1*000*).
 */
const GR = require("../js/gramaticas-regulares/gr-linear.js");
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

function format(value) {
  return JSON.stringify(value);
}

function sameArray(actual, expected) {
  if (!actual || actual.length !== expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (actual[i] !== expected[i]) return false;
  }
  return true;
}

function productionSet(productions) {
  return productions
    .map((production) => CFG.formatProduction(production))
    .sort()
    .join("; ");
}

function rowTriples(result) {
  return result.rows.map(
    (row) =>
      row.produccionOrigen + " | " + row.regla + " | " + row.produccionDestino
  );
}

const G14 = `Σ → λ
Σ → aA
Σ → aB
Σ → bB
Σ → a
Σ → b
A → aA
A → aB
B → bB
A → a
B → b`;

const G14_LEFT = `Σ → λ
A → a
B → a
B → b
Σ → a
Σ → b
A → Aa
B → Aa
B → Bb
Σ → Aa
Σ → Bb`;

const G14_TEXT = `Σ → λ | aA | aB | bB | a | b
A → aA | aB | a
B → bB | b`;

const G14_LEFT_TEXT = `Σ → λ | a | b | Aa | Bb
A → a | Aa
B → a | b | Aa | Bb`;

const G4 = `Σ → 1B
Σ → 1
A → 1B
B → 0A
A → 1`;

const G4_TEXT = `Σ → 1B | 1
A → 1B | 1
B → 0A`;

const G4_LEFT_TEXT = `B → 1 | A1
Σ → 1 | A1
A → B0`;

const G6 = `Σ → 1A
Σ → 0B
A → 1A
A → 0B
B → 0B
B → 0`;

const G6_TEXT = `Σ → 1A | 0B
A → 1A | 0B
B → 0B | 0`;

const G6_LEFT_TEXT = `A → 1 | A1
B → 0 | A0 | B0
Σ → B0`;

// -------------------------------------------------------------------
section("Clasificación de la forma estricta");

const class14 = GR.classify(G14);
check("El Ejemplo 14 es lineal por derecha", class14.ok && class14.kind === "derecha", format(class14.errors));
check("No hay errores de forma en el Ejemplo 14", class14.errors.length === 0);

const class14Left = GR.classify(G14_LEFT);
check(
  "El G′ del Ejemplo 14 es lineal por izquierda",
  class14Left.ok && class14Left.kind === "izquierda",
  format(class14Left.errors)
);

check(
  "classifyKind devuelve el string pedido",
  GR.classifyKind(G14) === "derecha" && GR.classifyKind(G14_LEFT) === "izquierda"
);

const onlyTerminals = GR.classify("Σ → a | b\nA → a | b");
check(
  "Solo producciones terminales: es a la vez derecha e izquierda",
  onlyTerminals.ok && onlyTerminals.kind === "ambas"
);
check(
  "Se avisa que se aplicará derecha → izquierda en Auto",
  onlyTerminals.warnings.some(
    (warning) =>
      warning.message.indexOf("a la vez") !== -1 &&
      warning.message.indexOf("derecha → izquierda") !== -1
  ),
  format(onlyTerminals.warnings)
);

const onlyLambda = GR.classify("Σ → λ");
check("Solo Σ → λ se acepta como ambas", onlyLambda.ok && onlyLambda.kind === "ambas");

// -------------------------------------------------------------------
section("Ejemplo 14: G → G′ por la tabla");

const conversion14 = GR.rightToLeft(G14);
check("La conversión G → G′ es válida", conversion14.ok, format(conversion14.errors));

const expected14Rows = [
  "Σ → λ | R5 | Σ → λ",
  "Σ → aA | R1 | A → a",
  "Σ → aB | R1 | B → a",
  "Σ → bB | R1 | B → b",
  "Σ → a | R4 | Σ → a",
  "Σ → b | R4 | Σ → b",
  "A → aA | R2 | A → Aa",
  "A → aB | R2 | B → Aa",
  "B → bB | R2 | B → Bb",
  "A → a | R3 | Σ → Aa",
  "B → b | R3 | Σ → Bb",
];
check(
  "Las 11 filas de conversión coinciden con el apunte",
  sameArray(rowTriples(conversion14), expected14Rows),
  format(rowTriples(conversion14))
);
check(
  "La gramática G′ coincide exactamente con el apunte",
  conversion14.resultText === G14_LEFT_TEXT,
  conversion14.resultText
);

// -------------------------------------------------------------------
section("Ejemplo 14: G′ → G por la tabla inversa");

const conversion14Back = GR.leftToRight(G14_LEFT);
check(
  "La conversión G′ → G es válida",
  conversion14Back.ok,
  format(conversion14Back.errors)
);

const expected14BackRows = [
  "Σ → λ | L5 | Σ → λ",
  "A → a | L1 | Σ → aA",
  "B → a | L1 | Σ → aB",
  "B → b | L1 | Σ → bB",
  "Σ → a | L4 | Σ → a",
  "Σ → b | L4 | Σ → b",
  "A → Aa | L2 | A → aA",
  "B → Aa | L2 | A → aB",
  "B → Bb | L2 | B → bB",
  "Σ → Aa | L3 | A → a",
  "Σ → Bb | L3 | B → b",
];
check(
  "Las 11 filas inversas coinciden con la tabla leída al revés",
  sameArray(rowTriples(conversion14Back), expected14BackRows),
  format(rowTriples(conversion14Back))
);
check(
  "G′ → G devuelve exactamente G",
  conversion14Back.resultText === G14_TEXT,
  conversion14Back.resultText
);
check(
  "Ida y vuelta: mismo conjunto de producciones",
  productionSet(conversion14Back.productions) === productionSet(CFG.parse(G14).P)
);

// -------------------------------------------------------------------
section("Ejemplo 14: derivaciones y espejado");

const derivation14 = GR.deriveRight(G14, "aabbb");
check("ω = aabbb ∈ L(G)", derivation14.ok && derivation14.accepted);
check(
  "La derivación en G es la del apunte",
  derivation14.derivation === "Σ ⇒ aA ⇒ aaB ⇒ aabB ⇒ aabbB ⇒ aabbb",
  derivation14.derivation
);

const mirrored14 = GR.mirrorDerivation(derivation14, conversion14);
check("El espejado de aabbb es válido", mirrored14.ok, format(mirrored14.errors));
check(
  "La derivación espejada es la del apunte",
  mirrored14.derivation === "Σ ⇒ Bb ⇒ Bbb ⇒ Bbbb ⇒ Aabbb ⇒ aabbb",
  mirrored14.derivation
);
check(
  "Cada paso espejado conserva la regla aplicada",
  sameArray(
    mirrored14.steps.map((step) => step.regla),
    ["R3", "R2", "R2", "R2", "R1"]
  ),
  format(mirrored14.steps.map((step) => step.regla))
);

const derivation14Short = GR.deriveRight(G14, "aab");
check(
  "La derivación corta de aab es la del apunte",
  derivation14Short.derivation === "Σ ⇒ aA ⇒ aaB ⇒ aab",
  derivation14Short.derivation
);

const mirrored14Short = GR.mirrorDerivation(derivation14Short, conversion14);
check(
  "La derivación espejada corta es la del apunte",
  mirrored14Short.derivation === "Σ ⇒ Bb ⇒ Aab ⇒ aab",
  mirrored14Short.derivation
);

const derivation14Left = GR.deriveLeft(G14_LEFT, "aabbb");
check(
  "La derivación en G′ leyendo desde el final es la del apunte",
  derivation14Left.ok &&
    derivation14Left.derivation === "Σ ⇒ Bb ⇒ Bbb ⇒ Bbbb ⇒ Aabbb ⇒ aabbb",
  derivation14Left.derivation
);

const mirrored14Back = GR.mirrorDerivation(derivation14Left, conversion14Back);
check(
  "El espejado inverso reconstruye la derivación en G",
  mirrored14Back.ok &&
    mirrored14Back.derivation === "Σ ⇒ aA ⇒ aaB ⇒ aabB ⇒ aabbB ⇒ aabbb",
  mirrored14Back.derivation
);

const flexibleMirror = GR.mirrorDerivation(G14, "aabbb", conversion14);
check(
  "mirrorDerivation también acepta (gramática, ω, conversión)",
  flexibleMirror.ok &&
    flexibleMirror.derivation === "Σ ⇒ Bb ⇒ Bbb ⇒ Bbbb ⇒ Aabbb ⇒ aabbb"
);

const swappedMirror = GR.mirrorDerivation(conversion14, derivation14);
check(
  "mirrorDerivation también acepta (conversión, derivación)",
  swappedMirror.ok &&
    swappedMirror.derivation === "Σ ⇒ Bb ⇒ Bbb ⇒ Bbbb ⇒ Aabbb ⇒ aabbb"
);

// -------------------------------------------------------------------
section("Ejemplo 4 de la Unidad II");

const conversion4 = GR.rightToLeft(G4);
check("El Ejemplo 4 es lineal por derecha", GR.classify(G4).kind === "derecha");
check(
  "Las filas del Ejemplo 4 coinciden con la tabla",
  sameArray(rowTriples(conversion4), [
    "Σ → 1B | R1 | B → 1",
    "Σ → 1 | R4 | Σ → 1",
    "A → 1B | R2 | B → A1",
    "B → 0A | R2 | A → B0",
    "A → 1 | R3 | Σ → A1",
  ]),
  format(rowTriples(conversion4))
);
check(
  "La G′ del Ejemplo 4 coincide con el apunte",
  conversion4.resultText === G4_LEFT_TEXT,
  conversion4.resultText
);
check(
  "Ida y vuelta en el Ejemplo 4",
  GR.leftToRight(conversion4.grammar).resultText === G4_TEXT,
  GR.leftToRight(conversion4.grammar).resultText
);

// -------------------------------------------------------------------
section("Ejemplo 6 de la Unidad II");

const conversion6 = GR.rightToLeft(G6);
check("El Ejemplo 6 es lineal por derecha", GR.classify(G6).kind === "derecha");
check(
  "Las filas del Ejemplo 6 coinciden con la tabla",
  sameArray(rowTriples(conversion6), [
    "Σ → 1A | R1 | A → 1",
    "Σ → 0B | R1 | B → 0",
    "A → 1A | R2 | A → A1",
    "A → 0B | R2 | B → A0",
    "B → 0B | R2 | B → B0",
    "B → 0 | R3 | Σ → B0",
  ]),
  format(rowTriples(conversion6))
);
check(
  "La G′ del Ejemplo 6 coincide con el apunte",
  conversion6.resultText === G6_LEFT_TEXT,
  conversion6.resultText
);
check(
  "Ida y vuelta en el Ejemplo 6",
  GR.leftToRight(conversion6.grammar).resultText === G6_TEXT,
  GR.leftToRight(conversion6.grammar).resultText
);

// -------------------------------------------------------------------
section("Equivalencia ≤ 6 en los tres ejemplos");

[
  ["Ejemplo 14", G14, conversion14],
  ["Ejemplo 4", G4, conversion4],
  ["Ejemplo 6", G6, conversion6],
].forEach(([name, source, conversion]) => {
  const forward = GR.equivalentUpTo(source, conversion.grammar, 6);
  const backward = GR.equivalentUpTo(conversion.grammar, source, 6);

  check(
    `${name}: L(G) = L(G′) para longitud ≤ 6`,
    forward.ok,
    format(forward.mismatches.slice(0, 5))
  );
  check(
    `${name}: la comparación inversa también da equivalente`,
    backward.ok,
    format(backward.mismatches.slice(0, 5))
  );
  check(
    `${name}: se compararon todos los strings del alfabeto`,
    forward.compared === 127 && forward.accepted1 === forward.accepted2,
    `compared=${forward.compared}, acepta G=${forward.accepted1}, acepta G′=${forward.accepted2}`
  );
});

const stringLength = GR.equivalentUpTo(G14, conversion14.grammar, "6");
check(
  "equivalentUpTo acepta la longitud como string",
  stringLength.ok && stringLength.compared === 127,
  `compared=${stringLength.compared}`
);

// -------------------------------------------------------------------
section("Reconocimiento y ω ∉ L");

check("accepts reconoce aabbb en G", GR.accepts(G14, "aabbb"));
check("accepts reconoce λ en G", GR.accepts(G14, ""));
check("accepts rechaza ba en G", GR.accepts(G14, "ba") === false);
check("accepts reconoce aabbb en G′", GR.accepts(G14_LEFT, "aabbb"));
check("accepts rechaza ba en G′", GR.accepts(G14_LEFT, "ba") === false);

const rejected = GR.deriveRight(G14, "ba");
check("ω = ba no se acepta", rejected.ok && rejected.accepted === false);
check(
  "El mensaje de rechazo es claro",
  rejected.message.indexOf("∉ L(G)") !== -1,
  rejected.message
);

const mirroredRejected = GR.mirrorDerivation(rejected, conversion14);
check(
  "No se puede espejar una palabra que no pertenece al lenguaje",
  mirroredRejected.ok === false && mirroredRejected.errors.length > 0
);

// -------------------------------------------------------------------
section("Errores de la forma estricta (con línea)");

const mixed = GR.classify("Σ → aA\nA → aB\nB → b\nA → Ba");
check("La gramática mixta se rechaza", mixed.ok === false);
check(
  "El error de gramática mixta indica una línea",
  mixed.errors.some(
    (error) => error.line > 0 && error.message.indexOf("mezcla") !== -1
  ),
  format(mixed.errors)
);

const sigmaRight = GR.classify("Σ → aA\nA → aΣ");
check("Σ en el lado derecho se rechaza", sigmaRight.ok === false);
check(
  "El error de Σ en el lado derecho indica la línea 2",
  sigmaRight.errors.some(
    (error) => error.line === 2 && error.message.indexOf("Σ") !== -1
  ),
  format(sigmaRight.errors)
);

const badLambda = GR.classify("Σ → aA\nA → λ");
check("A → λ con A ≠ Σ se rechaza", badLambda.ok === false);
check(
  "El error de λ indica la línea 2",
  badLambda.errors.some(
    (error) => error.line === 2 && error.message.indexOf("Σ → λ") !== -1
  ),
  format(badLambda.errors)
);

const twoTerminals = GR.classify("Σ → ab");
check("Más de un terminal se rechaza", twoTerminals.ok === false);
check(
  "El error de más de un terminal indica la línea 1",
  twoTerminals.errors.some(
    (error) => error.line === 1 && error.message.indexOf("más de un terminal") !== -1
  ),
  format(twoTerminals.errors)
);

const twoNonterminals = GR.classify("Σ → AB\nA → a\nB → b");
check("Dos no terminales en el lado derecho se rechaza", twoNonterminals.ok === false);

const unit = GR.classify("Σ → A\nA → a");
check("La producción unitaria se rechaza", unit.ok === false);

const missing = GR.classify("Σ → aA");
check("Un no terminal sin producciones se rechaza", missing.ok === false);
check(
  "El error de no terminal sin producciones indica la línea 1",
  missing.errors.some(
    (error) =>
      error.line === 1 && error.message.indexOf("no tiene producciones") !== -1
  ),
  format(missing.errors)
);

const empty = GR.classify("");
check("La entrada vacía se rechaza", empty.ok === false);

// -------------------------------------------------------------------
section("Dirección equivocada");

const wrongRight = GR.rightToLeft(G14_LEFT);
check(
  "rightToLeft rechaza una gramática lineal por izquierda",
  wrongRight.ok === false && wrongRight.errors.length > 0
);

const wrongLeft = GR.leftToRight(G14);
check(
  "leftToRight rechaza una gramática lineal por derecha",
  wrongLeft.ok === false && wrongLeft.errors.length > 0
);

// -------------------------------------------------------------------
section("Equivalencia con gramáticas inválidas");

const invalidEq = GR.equivalentUpTo("Σ → ab", G14, 6);
check("equivalentUpTo informa el error de la gramática inválida", invalidEq.ok === false);
check("No compara strings si hay errores", invalidEq.compared === 0);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
