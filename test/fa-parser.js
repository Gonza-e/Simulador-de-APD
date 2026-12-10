/**
 * Tests del parser de autómatas finitos (fa-parser.js).
 */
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

const EXAMPLE_1 = [
  "A, 1 -> A",
  "A, λ -> B",
  "B, 1 -> B",
  "B, 0 -> C",
  "B, λ -> C",
  "C, 0 -> D",
  "D, 0 -> B",
  "D, λ -> B",
  "I = {A, D}",
  "F = {B}",
].join("\n");

const EXAMPLE_2 = [
  "A, b -> C",
  "A, λ -> B",
  "B, a -> A",
  "B, λ -> C",
  "C, a -> D",
  "C, b -> D",
  "D, a -> B",
  "D, λ -> B",
  "I = {A}",
  "F = {B, D}",
].join("\n");

const EXAMPLE_3 = [
  "A, 1 -> A",
  "B, 2 -> B",
  "C, 3 -> C",
  "A, λ -> B",
  "B, λ -> C",
  "I = {A}",
  "F = {C}",
].join("\n");

// -------------------------------------------------------------------
section("Ejemplo 1: estructura y transiciones");

const parsed1 = FAParser.parse(EXAMPLE_1);

check("El autómata es válido", parsed1.ok === true, JSON.stringify(parsed1.errors));
check(
  "Q queda ordenado: A, B, C, D",
  parsed1.model.Q.join(",") === "A,B,C,D",
  parsed1.model.Q.join(",")
);
check(
  "Los símbolos conservan 1 y 0 en ese orden",
  parsed1.model.Sigma.join(",") === "1,0",
  parsed1.model.Sigma.join(",")
);
check("I = {A, D}", parsed1.model.I.join(",") === "A,D");
check("F = {B}", parsed1.model.F.join(",") === "B");
check(
  "A, 1 -> A",
  FA.destinations(parsed1.model, "A", "1").join(",") === "A"
);
check(
  "A, λ -> B se guarda en λ",
  FA.destinations(parsed1.model, "A", "λ").join(",") === "B"
);
check(
  "B, 0 -> C",
  FA.destinations(parsed1.model, "B", "0").join(",") === "C"
);
check(
  "D, λ -> B",
  FA.destinations(parsed1.model, "D", "λ").join(",") === "B"
);
check(
  "λ no aparece en el alfabeto",
  parsed1.model.Sigma.indexOf("λ") === -1
);

// -------------------------------------------------------------------
section("Ejemplo 2: el orden de columnas no depende de la entrada");

const parsed2 = FAParser.parse(EXAMPLE_2);
check(
  "Q se ordena alfabéticamente: A, B, C, D",
  parsed2.model.Q.join(",") === "A,B,C,D",
  parsed2.model.Q.join(",")
);
check(
  "Los símbolos quedan a, b aunque la entrada empiece con b",
  parsed2.model.Sigma.join(",") === "a,b",
  parsed2.model.Sigma.join(",")
);

const parsed3 = FAParser.parse(EXAMPLE_3);
check(
  "Ejemplo 3: los dígitos quedan en orden de aparición 1, 2, 3",
  parsed3.model.Sigma.join(",") === "1,2,3",
  parsed3.model.Sigma.join(",")
);

// -------------------------------------------------------------------
section("Varios destinos y sinónimos de λ");

const multi = FAParser.parse(
  ["A, a -> B, C", "A, lambda -> D", "A, ε -> E", "I = {A}", "F = {B}"].join("\n")
);
check("A, a -> B, C guarda los dos destinos", multi.ok === true);
check(
  "Los destinos múltiples conservan su orden",
  FA.destinations(multi.model, "A", "a").join(",") === "B,C",
  FA.destinations(multi.model, "A", "a").join(",")
);
check(
  "lambda y ε se normalizan a λ",
  FA.destinations(multi.model, "A", "λ").join(",") === "D,E",
  FA.destinations(multi.model, "A", "λ").join(",")
);

const noBraces = FAParser.parse(
  ["A, 0 -> B", "B, 0 -> A", "I = A", "F = B"].join("\n")
);
check("I y F también se aceptan sin llaves", noBraces.ok === true);
check("I = A", noBraces.model.I.join(",") === "A");
check("F = B", noBraces.model.F.join(",") === "B");

const noLambda = FAParser.parse(
  ["A, 0 -> B", "B, 0 -> A", "I = {A}", "F = {B}"].join("\n")
);
check(
  "Sin declaraciones λ, el alfabeto es solo 0",
  noLambda.model.Sigma.join(",") === "0"
);

// -------------------------------------------------------------------
section("Errores con número de línea");

const badSymbol = FAParser.parse(
  ["A, 0 -> A", "A, ab -> B", "I = {A}", "F = {A}"].join("\n")
);
check("Un símbolo de dos caracteres es error", badSymbol.ok === false);
check(
  "El error de símbolo indica la línea 2",
  badSymbol.errors.length > 0 && badSymbol.errors[0].line === 2,
  JSON.stringify(badSymbol.errors)
);

const badState = FAParser.parse(
  ["A, 0 -> B", "C, 0 -> [D]", "I = {A}", "F = {B}"].join("\n")
);
check("Un estado no alfanumérico es error", badState.ok === false);
check(
  "El error de estado indica la línea 2",
  badState.errors.length > 0 && badState.errors[0].line === 2,
  JSON.stringify(badState.errors)
);

const badComma = FAParser.parse(
  ["A 0 -> B", "I = {A}", "F = {B}"].join("\n")
);
check("Falta la coma entre estado y símbolo", badComma.ok === false);
check(
  "El error de coma indica la línea 1",
  badComma.errors.length > 0 && badComma.errors[0].line === 1,
  JSON.stringify(badComma.errors)
);

const badArrow = FAParser.parse(
  ["A, 0 -> B -> C", "I = {A}", "F = {B}"].join("\n")
);
check("Dos flechas en una línea es error", badArrow.ok === false);
check(
  "El error de flechas indica la línea 1",
  badArrow.errors.length > 0 && badArrow.errors[0].line === 1,
  JSON.stringify(badArrow.errors)
);

const badDeclaration = FAParser.parse(
  ["A, 0 -> B", "X = {A}", "I = {A}", "F = {B}"].join("\n")
);
check("Una declaración desconocida es error", badDeclaration.ok === false);
check(
  "El error de declaración indica la línea 2",
  badDeclaration.errors.length > 0 && badDeclaration.errors[0].line === 2,
  JSON.stringify(badDeclaration.errors)
);

const badBrace = FAParser.parse(
  ["A, 0 -> B", "I = {A", "F = {B}"].join("\n")
);
check("Una llave sin cerrar es error", badBrace.ok === false);
check(
  "El error de llave indica la línea 2",
  badBrace.errors.length > 0 && badBrace.errors[0].line === 2,
  JSON.stringify(badBrace.errors)
);

const empty = FAParser.parse("   \n  ");
check("Un texto vacío es error", empty.ok === false);
check(
  "El error de autómata vacío no tiene línea",
  empty.errors.length > 0 && empty.errors[0].line === 0,
  JSON.stringify(empty.errors)
);

// -------------------------------------------------------------------
section("Avisos: falta I/F y transiciones repetidas");

const missingSets = FAParser.parse(["A, 0 -> A"].join("\n"));
check("Sin I/F el autómata sigue siendo válido", missingSets.ok === true);
check(
  "Se avisa que falta I",
  missingSets.warnings.some((w) => w.message.indexOf("No se declaró I") !== -1)
);
check(
  "Se avisa que falta F",
  missingSets.warnings.some((w) => w.message.indexOf("No se declaró F") !== -1)
);

const duplicated = FAParser.parse(
  ["A, 0 -> B", "A, 0 -> B", "I = {A}", "F = {B}"].join("\n")
);
check("Una transición repetida no es error", duplicated.ok === true);
check(
  "Se avisa la transición repetida en la línea 2",
  duplicated.warnings.some((warning) => warning.line === 2)
);
check(
  "La transición repetida no duplica el destino",
  FA.destinations(duplicated.model, "A", "0").join(",") === "B"
);

const repeatedI = FAParser.parse(
  ["A, 0 -> A", "I = {A}", "I = {B}", "F = {A}"].join("\n")
);
check("Dos declaraciones I se unen", repeatedI.model.I.join(",") === "A,B");
check(
  "Se avisa que I estaba repetido",
  repeatedI.warnings.some((warning) => warning.message.indexOf("ya se había") !== -1)
);

// -------------------------------------------------------------------
section("format()");

const formatted = FAParser.format(parsed1.model);
check(
  "format() incluye una transición λ con el símbolo λ",
  formatted.indexOf("A, λ -> B") !== -1,
  formatted
);
check(
  "format() incluye I y F",
  formatted.indexOf("I = {A, D}") !== -1 && formatted.indexOf("F = {B}") !== -1,
  formatted
);

const reparsed = FAParser.parse(formatted);
check("format() se puede volver a parsear", reparsed.ok === true);
check(
  "El texto reformateado conserva Q, Σ, I y F",
  reparsed.model.Q.join(",") === parsed1.model.Q.join(",") &&
    reparsed.model.Sigma.join(",") === parsed1.model.Sigma.join(",") &&
    reparsed.model.I.join(",") === parsed1.model.I.join(",") &&
    reparsed.model.F.join(",") === parsed1.model.F.join(",")
);

function transitionText(model) {
  return FA.transitions(model)
    .map((transition) => {
      return (
        transition.state +
        "," +
        transition.symbol +
        "->" +
        transition.destinations.join("+")
      );
    })
    .join(";");
}

check(
  "El texto reformateado conserva todas las transiciones",
  transitionText(reparsed.model) === transitionText(parsed1.model),
  transitionText(reparsed.model)
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
