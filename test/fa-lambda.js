/**
 * Tests del núcleo AEF-λ → AEFND (fa-lambda.js).
 *
 * Incluye los cuatro ejemplos dorados del apunte, casos borde y la
 * verificación por equivalencia: M (con λ) y M' aceptan exactamente los
 * mismos strings de longitud ≤ 6.
 */
const FA = require("../js/automatas-finitos/fa-model.js");
const FAParser = require("../js/automatas-finitos/fa-parser.js");
const FALambda = require("../js/automatas-finitos/fa-lambda.js");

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

function braces(states) {
  return "{" + states.join(",") + "}";
}

function rowsTable1(result) {
  return result.table1.rows.map(function (row) {
    return [
      row.state,
      result.Sigma.map(function (symbol) {
        return row.cells[symbol].join(",");
      }),
      row.lambda.join(","),
      braces(row.closure),
      row.final ? "1" : "",
    ].flat();
  });
}

function rowsTable2(result) {
  return result.table2.rows.map(function (row) {
    return [
      "λ[" + row.state + "]",
      result.Sigma.map(function (symbol) {
        const set = row.cells[symbol].set;
        return set.length > 0 ? braces(set) : "";
      }),
      row.final ? "1" : "",
    ].flat();
  });
}

function rowsTable3(result) {
  return result.table3.rows.map(function (row) {
    return [
      row.state,
      result.Sigma.map(function (symbol) {
        return row.cells[symbol].set.join(",");
      }),
      row.final ? "1" : "",
    ].flat();
  });
}

function analyzeText(text) {
  const parsed = FAParser.parse(text);
  if (!parsed.ok) {
    throw new Error(JSON.stringify(parsed.errors));
  }
  return { parsed: parsed, result: FALambda.analyze(parsed.model) };
}

function equalRows(name, actual, expected) {
  check(
    name,
    JSON.stringify(actual) === JSON.stringify(expected),
    "obtenido: " + JSON.stringify(actual) + "\nesperado: " + JSON.stringify(expected)
  );
}

// -------------------------------------------------------------------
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

const EXAMPLE_4 = [
  "A, b -> E",
  "A, λ -> B",
  "B, a -> B",
  "B, λ -> C",
  "C, b -> D",
  "C, λ -> E",
  "D, b -> C",
  "E, a -> E",
  "I = {A}",
  "F = {E}",
].join("\n");

// -------------------------------------------------------------------
section("Ejemplo 1: clausuras y F'");

const example1 = analyzeText(EXAMPLE_1);
const result1 = example1.result;

check(
  "λ[A] = {A,B,C}",
  result1.closureByState.A.join(",") === "A,B,C",
  result1.closureByState.A.join(",")
);
check("λ[B] = {B,C}", result1.closureByState.B.join(",") === "B,C");
check("λ[C] = {C}", result1.closureByState.C.join(",") === "C");
check("λ[D] = {B,C,D}", result1.closureByState.D.join(",") === "B,C,D");
check("F' = {A, B, D}", result1.Fp.join(",") === "A,B,D", result1.Fp.join(","));

check(
  "La línea de A despliega λ[B]",
  result1.closures[0].text === "λ[A] = {A} U λ[B] = {A,B,C}",
  result1.closures[0].text
);
check(
  "La línea de C no despliega nada",
  result1.closures[2].text === "λ[C] = {C}",
  result1.closures[2].text
);
check(
  "La línea de D muestra el orden de aparición y el ordenado",
  result1.closures[3].text === "λ[D] = {D} U λ[B] = {D,B,C} = {B,C,D}",
  result1.closures[3].text
);

equalRows("Tabla 1 del ejemplo 1", rowsTable1(result1), [
  ["A", "A", "", "B", "{A,B,C}", "1"],
  ["B", "B", "C", "C", "{B,C}", "1"],
  ["C", "", "D", "", "{C}", ""],
  ["D", "", "B", "B", "{B,C,D}", "1"],
]);

equalRows("Tabla 2 del ejemplo 1", rowsTable2(result1), [
  ["λ[A]", "{A,B}", "{C,D}", "1"],
  ["λ[B]", "{B}", "{C,D}", "1"],
  ["λ[C]", "", "{D}", ""],
  ["λ[D]", "{B}", "{B,C,D}", "1"],
]);

equalRows("Tabla 3 del ejemplo 1", rowsTable3(result1), [
  ["A", "A,B,C", "B,C,D", "1"],
  ["B", "B,C", "B,C,D", "1"],
  ["C", "", "B,C,D", ""],
  ["D", "B,C", "B,C,D", "1"],
]);

check(
  "El AEFND conserva I = {A, D}",
  result1.nfa.I.join(",") === "A,D"
);
check("El AEFND tiene F' = {A, B, D}", result1.nfa.F.join(",") === "A,B,D");
check(
  "El AEFND no tiene transiciones λ",
  FA.destinations(result1.nfa, "A", "λ").length === 0
);

// -------------------------------------------------------------------
section("Ejemplo 2: tablas doradas");

const example2 = analyzeText(EXAMPLE_2);
const result2 = example2.result;

check("F' = {A, B, D}", result2.Fp.join(",") === "A,B,D", result2.Fp.join(","));
check(
  "Las columnas del alfabeto son a, b",
  result2.Sigma.join(",") === "a,b",
  result2.Sigma.join(",")
);

equalRows("Tabla 1 del ejemplo 2", rowsTable1(result2), [
  ["A", "", "C", "B", "{A,B,C}", "1"],
  ["B", "A", "", "C", "{B,C}", "1"],
  ["C", "D", "D", "", "{C}", ""],
  ["D", "B", "", "B", "{B,C,D}", "1"],
]);

equalRows("Tabla 2 del ejemplo 2", rowsTable2(result2), [
  ["λ[A]", "{A,D}", "{C,D}", "1"],
  ["λ[B]", "{A,D}", "{D}", "1"],
  ["λ[C]", "{D}", "{D}", ""],
  ["λ[D]", "{A,B,D}", "{D}", "1"],
]);

equalRows("Tabla 3 del ejemplo 2", rowsTable3(result2), [
  ["A", "A,B,C,D", "B,C,D", "1"],
  ["B", "A,B,C,D", "B,C,D", "1"],
  ["C", "B,C,D", "B,C,D", ""],
  ["D", "A,B,C,D", "B,C,D", "1"],
]);

// -------------------------------------------------------------------
section("Ejemplo 3: a*b*c* con 1, 2, 3");

const example3 = analyzeText(EXAMPLE_3);
const result3 = example3.result;

check("F' = {A, B, C}", result3.Fp.join(",") === "A,B,C");

equalRows("Tabla 2 del ejemplo 3", rowsTable2(result3), [
  ["λ[A]", "{A}", "{B}", "{C}", "1"],
  ["λ[B]", "", "{B}", "{C}", "1"],
  ["λ[C]", "", "", "{C}", "1"],
]);

equalRows("Tabla 3 del ejemplo 3", rowsTable3(result3), [
  ["A", "A,B,C", "B,C", "C", "1"],
  ["B", "", "B,C", "C", "1"],
  ["C", "", "", "C", "1"],
]);

function findDetail(result, state, symbol) {
  const found = result.details.filter(function (detail) {
    return detail.state === state && detail.symbol === symbol;
  });
  return found.length > 0 ? found[0].text : null;
}

check(
  "Detalle A,1: λ[A] = {A,B,C}",
  findDetail(result3, "A", "1") ===
    "λ[P(λ[A],1)] = λ[P({A,B,C},1)] = λ[A] = {A,B,C}",
  findDetail(result3, "A", "1")
);
check(
  "Detalle B,1: el conjunto intermedio es vacío",
  findDetail(result3, "B", "1") ===
    "λ[P(λ[B],1)] = λ[P({B,C},1)] = λ[] = {}",
  findDetail(result3, "B", "1")
);
check(
  "Detalle C,3: λ[C] = {C}",
  findDetail(result3, "C", "3") ===
    "λ[P(λ[C],3)] = λ[P({C},3)] = λ[C] = {C}",
  findDetail(result3, "C", "3")
);

check(
  "Nota de estados que pasan a ser finales",
  result3.notes.finals !== null &&
    result3.notes.finals.text ===
      "A y B no son finales en el AEF-λ, pero su λ-clausura incluye un estado final (C), por eso son finales en el AEF resultante.",
  result3.notes.finals ? result3.notes.finals.text : "null"
);
check(
  "Nota de estado sin transiciones λ",
  result3.notes.noLambda !== null &&
    result3.notes.noLambda.text ===
      "Si un estado no tiene transiciones λ, su λ-clausura es el estado mismo: λ[C] = {C}.",
  result3.notes.noLambda ? result3.notes.noLambda.text : "null"
);

// -------------------------------------------------------------------
section("Ejemplo 4: parcial 10p.1");

const example4 = analyzeText(EXAMPLE_4);
const result4 = example4.result;

check(
  "Q queda A, B, C, D, E",
  result4.Q.join(",") === "A,B,C,D,E",
  result4.Q.join(",")
);
check(
  "F' = {A, B, C, E}",
  result4.Fp.join(",") === "A,B,C,E",
  result4.Fp.join(",")
);
check(
  "λ[A] = {A,B,C,E}",
  result4.closureByState.A.join(",") === "A,B,C,E"
);

equalRows("Tabla 1 del ejemplo 4", rowsTable1(result4), [
  ["A", "", "E", "B", "{A,B,C,E}", "1"],
  ["B", "B", "", "C", "{B,C,E}", "1"],
  ["C", "", "D", "E", "{C,E}", "1"],
  ["D", "", "C", "", "{D}", ""],
  ["E", "E", "", "", "{E}", "1"],
]);

equalRows("Tabla 2 del ejemplo 4", rowsTable2(result4), [
  ["λ[A]", "{B,E}", "{D,E}", "1"],
  ["λ[B]", "{B,E}", "{D}", "1"],
  ["λ[C]", "{E}", "{D}", "1"],
  ["λ[D]", "", "{C}", ""],
  ["λ[E]", "{E}", "", "1"],
]);

equalRows("Tabla 3 del ejemplo 4", rowsTable3(result4), [
  ["A", "B,C,E", "D,E", "1"],
  ["B", "B,C,E", "D", "1"],
  ["C", "E", "D", "1"],
  ["D", "", "C,E", ""],
  ["E", "E", "", "1"],
]);

// -------------------------------------------------------------------
section("Caso borde: ciclo de λ");

const cycleText = [
  "A, λ -> B",
  "B, λ -> A",
  "A, a -> C",
  "B, b -> C",
  "C, a -> C",
  "C, b -> C",
  "I = {A}",
  "F = {C}",
].join("\n");

const cycle = analyzeText(cycleText);
const cycleResult = cycle.result;

check(
  "El ciclo λ da λ[A] = {A,B}",
  cycleResult.closureByState.A.join(",") === "A,B",
  cycleResult.closureByState.A.join(",")
);
check(
  "La línea no despliega la recursión",
  cycleResult.closures[0].text === "λ[A] = {A,B}",
  cycleResult.closures[0].text
);
check(
  "Se guarda el camino del ciclo A → B → A",
  cycleResult.closures[0].kind === "cycle" &&
    cycleResult.closures[0].cyclePath.join("→") === "A→B→A",
  JSON.stringify(cycleResult.closures[0])
);
check(
  "F' = {C}: los estados del ciclo no son finales",
  cycleResult.Fp.join(",") === "C",
  cycleResult.Fp.join(",")
);
check(
  "A no tiene transición λ propia en el AEFND",
  FA.destinations(cycleResult.nfa, "A", "λ").length === 0
);

// -------------------------------------------------------------------
section("Caso borde: autómata sin transiciones λ");

const noLambdaText = [
  "A, a -> B",
  "B, b -> A",
  "I = {A}",
  "F = {B}",
].join("\n");
const noLambda = analyzeText(noLambdaText).result;

check(
  "Todas las clausuras son el estado mismo",
  noLambda.closures.every(function (entry) {
    return entry.set.length === 1 && entry.set[0] === entry.state;
  })
);
check(
  "Tabla 3 = P directo",
  noLambda.table3.rows.every(function (row) {
    const direct = FA.destinations(noLambda.model, row.state, "a");
    const directB = FA.destinations(noLambda.model, row.state, "b");
    return (
      row.cells.a.set.join(",") === direct.join(",") &&
      row.cells.b.set.join(",") === directB.join(",")
    );
  })
);
check(
  "La nota de estados sin λ los menciona a todos",
  noLambda.notes.noLambda !== null &&
    noLambda.notes.noLambda.states.join(",") === "A,B",
  noLambda.notes.noLambda ? noLambda.notes.noLambda.text : "null"
);

// -------------------------------------------------------------------
section("Caso borde: estados sin transiciones y alfabeto de un símbolo");

const sparse = analyzeText(
  ["A, 0 -> B", "I = {A}", "F = {B}"].join("\n")
).result;

check("B no tiene transiciones", sparse.table1.rows[1].cells["0"].length === 0);
check(
  "B sigue siendo final porque λ[B] = {B}",
  sparse.table1.rows[1].final === true
);
check(
  "La Tabla 3 de B queda vacía",
  sparse.table3.rows[1].cells["0"].set.length === 0
);

const single = analyzeText(
  ["A, 0 -> A", "I = {A}", "F = {A}"].join("\n")
).result;
check("Alfabeto de un solo símbolo", single.Sigma.join(",") === "0");
check(
  "El AEFND acepta cualquier cantidad de 0",
  FA.accepts(single.nfa, "") === true &&
    FA.accepts(single.nfa, "0") === true &&
    FA.accepts(single.nfa, "000000") === true
);

// -------------------------------------------------------------------
section("Equivalencia M ≡ M' para strings de longitud ≤ 6");

function stringsUpTo(alphabet, maxLength) {
  const result = [""];

  function extend(prefix, length) {
    if (length === maxLength) {
      return;
    }
    alphabet.forEach(function (symbol) {
      const next = prefix + symbol;
      result.push(next);
      extend(next, length + 1);
    });
  }

  extend("", 0);
  return result;
}

function checkEquivalence(name, text) {
  const parsed = FAParser.parse(text);
  const result = FALambda.analyze(parsed.model);
  const strings = stringsUpTo(parsed.model.Sigma, 6);
  let differences = 0;
  let firstDifference = null;

  strings.forEach(function (input) {
    const original = FA.accepts(parsed.model, input);
    const converted = FA.accepts(result.nfa, input);
    if (original !== converted) {
      differences++;
      if (firstDifference === null) {
        firstDifference = input === "" ? "λ" : input;
      }
    }
  });

  check(
    name + " (" + strings.length + " strings)",
    differences === 0,
    differences > 0
      ? differences +
        " diferencias; primer contraejemplo: " +
        firstDifference
      : ""
  );
}

const cycleForEquivalence = [
  "A, λ -> B",
  "B, λ -> A",
  "A, a -> C",
  "B, b -> C",
  "C, a -> C",
  "C, b -> C",
  "I = {A}",
  "F = {C}",
].join("\n");

checkEquivalence("Ejemplo 1", EXAMPLE_1);
checkEquivalence("Ejemplo 2", EXAMPLE_2);
checkEquivalence("Ejemplo 3", EXAMPLE_3);
checkEquivalence("Ejemplo 4", EXAMPLE_4);
checkEquivalence("Ciclo de λ", cycleForEquivalence);

// Un caso extra: dos iniciales y λ hacia un final.
checkEquivalence(
  "Dos iniciales con λ a un final",
  [
    "A, λ -> C",
    "B, λ -> C",
    "C, a -> C",
    "D, b -> D",
    "I = {A, B, D}",
    "F = {C, D}",
  ].join("\n")
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
