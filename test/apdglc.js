/**
 * Tests del módulo de construcción de GLC a partir de un APD propio
 * (js/conversion-automata-pila-gramatica/apdglc.js), según la Tabla 2 de SSL3 (Unidad IV).
 *
 * Casos de oro tomados de docs/apd-glc.md:
 *   - M_dp, M_cm y M_mi, comparados producción por producción.
 *   - APDP del Ejemplo 1 de la Unidad IV, por conteos y listas de R1/R4/R5/R6.
 *   - APD impropio, que debe rechazarse con la instrucción impropia.
 */
const PDAParser = require("../js/automatas-pila/parser.js");
const PDASimulator = require("../js/automatas-pila/simulator.js");
const APDGLC = require("../js/conversion-automata-pila-gramatica/apdglc.js");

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

function build(text) {
  const model = PDAParser.parseProgram(text);
  if (model.errors.length > 0) {
    throw new Error("El APD de prueba no parsea: " + format(model.errors));
  }
  return APDGLC.buildGrammar(model);
}

function productionsOf(result, numero) {
  return result.reglas[numero].filas.map((fila) => fila.produccion);
}

function checkProductions(name, result, numero, expected) {
  const actual = productionsOf(result, numero);
  check(name, sameArray(actual, expected), format(actual));
}

function checkNoApply(name, result, numero, motivoFragment) {
  const rule = result.reglas[numero];
  check(
    name,
    rule.aplica === false &&
      typeof rule.motivo === "string" &&
      rule.motivo.indexOf(motivoFragment) !== -1,
    format({ aplica: rule.aplica, motivo: rule.motivo })
  );
}

// ---------------------------------------------------------------------
const MDP = `1] scan ((,2) ([,3) (),4) (],5)
2] write (a,1)
3] write (b,1)
4] read (a,1)
5] read (b,1)
I = { 1 }
F = { 1 }`;

const MCM = `1] scan (a,2) (b,3) (c,4)
2] write (a,1)
3] write (b,1)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = { 1 }
F = { 4 }`;

const MMI = `1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = { 1 }
F = { 4 }`;

const EJ1 = `1] write (b,1) (b,2) (b,3)
2] write (a,1) (a,3)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = { 1, 3, 5 }
F = { 5 }`;

const IMPROPER = `1] write (b,1) (b,2)
2] write (a,1) (a,5)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = { 1 }
F = { 5 }`;

// ---------------------------------------------------------------------
section("M_dp — doble paréntesis");

const mdp = build(MDP);
check("M_dp es propio", mdp.proper === true);
check("M_dp: Q = {1,2,3,4,5}", sameArray(mdp.Q, ["1", "2", "3", "4", "5"]));
check("M_dp: B = {1}", sameArray(mdp.B, ["1"]));
check("M_dp: |N| = 5", mdp.N.length === 5);
check(
  "M_dp: B registra el origen de 1",
  mdp.Bdetalle.length === 1 &&
    mdp.Bdetalle[0].estado === "1" &&
    mdp.Bdetalle[0].origenes.indexOf("I") !== -1 &&
    mdp.Bdetalle[0].origenes.indexOf("2] write (a,1)") !== -1 &&
    mdp.Bdetalle[0].origenes.indexOf("3] write (b,1)") !== -1,
  format(mdp.Bdetalle)
);
check("M_dp: L(M) = T(1,1)", mdp.lenguaje.texto === "L(M) = T(1,1)", mdp.lenguaje.texto);

checkProductions("M_dp: R1 coincide con el apunte", mdp, 1, [
  "N(1,2) → (",
  "N(1,3) → [",
  "N(1,4) → )",
  "N(1,5) → ]",
]);
checkProductions("M_dp: R2 coincide con el apunte", mdp, 2, [
  "N(1,2) → N(1,1) (",
  "N(1,3) → N(1,1) [",
  "N(1,4) → N(1,1) )",
  "N(1,5) → N(1,1) ]",
]);
checkProductions("M_dp: R3 coincide con el apunte", mdp, 3, [
  "N(1,1) → N(1,2) N(1,4)",
  "N(1,1) → N(1,3) N(1,5)",
]);
checkNoApply(
  "M_dp: R4 no se aplica porque los write no están en B",
  mdp,
  4,
  "ningún write tiene su rótulo en B"
);
checkProductions("M_dp: R5 coincide con el apunte", mdp, 5, ["Σ → N(1,1)"]);
checkProductions("M_dp: R6 coincide con el apunte", mdp, 6, ["Σ → λ"]);
check(
  "M_dp: total 12 y conteos por regla",
  mdp.total === 12 &&
    mdp.counts[1] === 4 &&
    mdp.counts[2] === 4 &&
    mdp.counts[3] === 2 &&
    mdp.counts[4] === 0 &&
    mdp.counts[5] === 1 &&
    mdp.counts[6] === 1,
  format(mdp.counts)
);
check(
  "M_dp: las producciones planas respetan el orden R1 → R6",
  mdp.productions.length === 12 &&
    mdp.productions[0].regla === 1 &&
    mdp.productions[11].regla === 6,
  format(mdp.productions.map((p) => p.regla))
);

// ---------------------------------------------------------------------
section("M_cm — imagen especular con marcador central");

const mcm = build(MCM);
check("M_cm es propio", mcm.proper === true);
check("M_cm: B = {1}", sameArray(mcm.B, ["1"]));
check("M_cm: |N| = 6", mcm.N.length === 6);
check("M_cm: L(M) = T(1,4)", mcm.lenguaje.texto === "L(M) = T(1,4)", mcm.lenguaje.texto);

checkProductions("M_cm: R1 coincide con el apunte", mcm, 1, [
  "N(1,2) → a",
  "N(1,3) → b",
  "N(1,4) → c",
]);
checkProductions("M_cm: R2 coincide con el apunte", mcm, 2, [
  "N(1,2) → N(1,1) a",
  "N(1,3) → N(1,1) b",
  "N(1,4) → N(1,1) c",
  "N(1,5) → N(1,4) a",
  "N(1,6) → N(1,4) b",
]);
checkProductions("M_cm: R3 coincide con el apunte", mcm, 3, [
  "N(1,4) → N(1,2) N(1,5)",
  "N(1,4) → N(1,3) N(1,6)",
]);
checkNoApply(
  "M_cm: R4 no se aplica",
  mcm,
  4,
  "ningún write tiene su rótulo en B"
);
checkProductions("M_cm: R5 coincide con el apunte", mcm, 5, ["Σ → N(1,4)"]);
checkNoApply("M_cm: R6 no se aplica porque I ∩ F = ∅", mcm, 6, "I ∩ F = ∅");
check(
  "M_cm: total 11 y conteos por regla",
  mcm.total === 11 &&
    mcm.counts[1] === 3 &&
    mcm.counts[2] === 5 &&
    mcm.counts[3] === 2 &&
    mcm.counts[4] === 0 &&
    mcm.counts[5] === 1 &&
    mcm.counts[6] === 0,
  format(mcm.counts)
);
check(
  "M_cm: N(1,1) queda sin producciones propias (es inútil y se conserva)",
  mcm.productions.every((production) => production.lhs !== "N(1,1)")
);

// ---------------------------------------------------------------------
section("M_mi — imagen especular no determinística");

const mmi = build(MMI);
check("M_mi es propio", mmi.proper === true);
check("M_mi: B = {1,4}", sameArray(mmi.B, ["1", "4"]));
check("M_mi: |N| = 12", mmi.N.length === 12);
check(
  "M_mi: 4 aparece en B por los write de 2] y 3]",
  mmi.Bdetalle.some(
    (item) =>
      item.estado === "4" &&
      item.origenes.indexOf("2] write (a,4)") !== -1 &&
      item.origenes.indexOf("3] write (b,4)") !== -1
  ),
  format(mmi.Bdetalle)
);

checkProductions("M_mi: R1 coincide con el apunte", mmi, 1, [
  "N(1,2) → a",
  "N(1,3) → b",
  "N(4,5) → a",
  "N(4,6) → b",
]);
checkProductions("M_mi: R2 coincide con el apunte", mmi, 2, [
  "N(1,2) → N(1,1) a",
  "N(1,3) → N(1,1) b",
  "N(1,5) → N(1,4) a",
  "N(1,6) → N(1,4) b",
  "N(4,2) → N(4,1) a",
  "N(4,3) → N(4,1) b",
  "N(4,5) → N(4,4) a",
  "N(4,6) → N(4,4) b",
]);
checkProductions("M_mi: R3 coincide con el apunte", mmi, 3, [
  "N(1,4) → N(1,2) N(1,5)",
  "N(1,4) → N(1,2) N(4,5)",
  "N(1,4) → N(1,3) N(1,6)",
  "N(1,4) → N(1,3) N(4,6)",
  "N(4,4) → N(4,2) N(1,5)",
  "N(4,4) → N(4,2) N(4,5)",
  "N(4,4) → N(4,3) N(1,6)",
  "N(4,4) → N(4,3) N(4,6)",
]);
checkNoApply(
  "M_mi: R4 no se aplica porque los write no están en B",
  mmi,
  4,
  "ningún write tiene su rótulo en B"
);
checkProductions("M_mi: R5 coincide con el apunte", mmi, 5, ["Σ → N(1,4)"]);
checkNoApply("M_mi: R6 no se aplica", mmi, 6, "I ∩ F = ∅");
check(
  "M_mi: total 21 y conteos por regla",
  mmi.total === 21 &&
    mmi.counts[1] === 4 &&
    mmi.counts[2] === 8 &&
    mmi.counts[3] === 8 &&
    mmi.counts[4] === 0 &&
    mmi.counts[5] === 1 &&
    mmi.counts[6] === 0,
  format(mmi.counts)
);

// ---------------------------------------------------------------------
section("APDP del Ejemplo 1 — ejercita la Regla 4");

const ej1 = build(EJ1);
check("Ej. 1 es propio", ej1.proper === true);
check("Ej. 1: B = {1,2,3,5}", sameArray(ej1.B, ["1", "2", "3", "5"]));
check("Ej. 1: Q = {1,2,3,4,5}", sameArray(ej1.Q, ["1", "2", "3", "4", "5"]));
check("Ej. 1: |N| = 20", ej1.N.length === 20);
check(
  "Ej. 1: L(M) = T(1,5) ∪ T(3,5) ∪ T(5,5)",
  ej1.lenguaje.texto === "L(M) = T(1,5) ∪ T(3,5) ∪ T(5,5)",
  ej1.lenguaje.texto
);

checkProductions("Ej. 1: R1 coincide con el apunte", ej1, 1, [
  "N(3,4) → x",
  "N(3,5) → y",
]);
check(
  "Ej. 1: R2 tiene 8 producciones",
  ej1.reglas[2].filas.length === 8,
  format(ej1.reglas[2].filas.length)
);
check(
  "Ej. 1: R3 tiene 32 producciones",
  ej1.reglas[3].filas.length === 32,
  format(ej1.reglas[3].filas.length)
);
checkProductions("Ej. 1: R4 coincide con el apunte", ej1, 4, [
  "N(1,3) → N(1,4)",
  "N(1,5) → N(1,4)",
  "N(1,3) → N(2,4)",
  "N(1,5) → N(2,4)",
  "N(1,3) → N(3,4)",
  "N(1,5) → N(3,4)",
  "N(2,4) → N(1,5)",
  "N(2,4) → N(3,5)",
]);
checkProductions("Ej. 1: R5 coincide con el apunte", ej1, 5, [
  "Σ → N(1,5)",
  "Σ → N(3,5)",
  "Σ → N(5,5)",
]);
checkProductions("Ej. 1: R6 coincide con el apunte", ej1, 6, ["Σ → λ"]);
check(
  "Ej. 1: total 54 y conteos por regla",
  ej1.total === 54 &&
    ej1.counts[1] === 2 &&
    ej1.counts[2] === 8 &&
    ej1.counts[3] === 32 &&
    ej1.counts[4] === 8 &&
    ej1.counts[5] === 3 &&
    ej1.counts[6] === 1,
  format(ej1.counts)
);

// ---------------------------------------------------------------------
section("APD impropio");

const improper = build(IMPROPER);
check("El APD impropio se rechaza", improper.proper === false);
check("Se informa exactamente una instrucción impropia", improper.improper.length === 1);
check(
  "La instrucción impropia es 2] write (a,5)",
  improper.improper[0].label === "2" &&
    improper.improper[0].symbol === "a" &&
    improper.improper[0].to === "5" &&
    improper.improper[0].texto.indexOf("2] write (a,5)") !== -1 &&
    improper.improper[0].texto.indexOf("el estado 5 rotula un read") !== -1,
  format(improper.improper)
);
check(
  "Se muestra el aviso de convertir el APD a propio",
  improper.errors.some(
    (error) =>
      error.message.indexOf("Convertí el APD a propio") !== -1 &&
      error.message.indexOf("Proposición 1") !== -1
  ),
  format(improper.errors)
);
check(
  "No se generan reglas ni producciones para un APD impropio",
  Object.keys(improper.reglas).length === 0 &&
    improper.productions.length === 0 &&
    improper.total === 0
);

// ---------------------------------------------------------------------
section("Casos borde");

const noScan = build(`1] write (a,1)
I = { 1 }
F = { 1 }`);
check("Sin scan: el APD es propio", noScan.proper === true);
checkNoApply("Sin scan: R1 no se aplica", noScan, 1, "ningún scan tiene rótulo en B");
checkNoApply("Sin scan: R2 no se aplica", noScan, 2, "M no tiene instrucciones scan");
checkNoApply("Sin scan: R3 no se aplica", noScan, 3, "no hay un par write (u) / read (u)");
checkNoApply("Sin scan: R4 no se aplica", noScan, 4, "ningún write tiene su rótulo en B");
checkProductions("Sin scan: R5 sí se aplica", noScan, 5, ["Σ → N(1,1)"]);
checkProductions("Sin scan: R6 sí se aplica", noScan, 6, ["Σ → λ"]);

const noPair = build(`1] scan (x,2)
2] write (a,1)
3] read (b,1)
I = { 1 }
F = { 2 }`);
check("Sin pares write/read del mismo símbolo: es propio", noPair.proper === true);
checkNoApply("Sin par write/read: R3 no se aplica", noPair, 3, "no hay un par write (u) / read (u)");
checkNoApply("Sin par write/read: R4 no se aplica", noPair, 4, "ningún write tiene su rótulo en B");
checkProductions("Sin par write/read: R5 se aplica", noPair, 5, ["Σ → N(1,2)"]);

const emptyFinal = build(`1] scan (a,1)
I = { 1 }
F = { }`);
check("F vacío: el APD es propio", emptyFinal.proper === true);
check("F vacío: L(M) = ∅", emptyFinal.lenguaje.texto === "L(M) = ∅", emptyFinal.lenguaje.texto);
checkNoApply("F vacío: R5 no se aplica", emptyFinal, 5, "no hay (q ∈ I, q' ∈ F)");
checkNoApply("F vacío: R6 no se aplica", emptyFinal, 6, "I ∩ F = ∅");
check("F vacío: R1 y R2 sí se aplican", emptyFinal.counts[1] === 1 && emptyFinal.counts[2] === 1);

const severalInitial = build(`1] scan (a,2)
2] read (a,1)
I = { 1, 2 }
F = { 2 }`);
check("Varios iniciales: B = {1,2}", sameArray(severalInitial.B, ["1", "2"]));
check("Varios iniciales: |N| = 4", severalInitial.N.length === 4);
check(
  "Varios iniciales: R2 tiene una producción por cada q ∈ B",
  sameArray(productionsOf(severalInitial, 2), [
    "N(1,2) → N(1,1) a",
    "N(2,2) → N(2,1) a",
  ]),
  format(productionsOf(severalInitial, 2))
);
check(
  "Varios iniciales: R5 tiene una producción por cada par I × F",
  sameArray(productionsOf(severalInitial, 5), ["Σ → N(1,2)", "Σ → N(2,2)"]),
  format(productionsOf(severalInitial, 5))
);
checkProductions("Varios iniciales: R6 se aplica", severalInitial, 6, ["Σ → λ"]);

const successorOnly = build(`1] scan (a,7)
I = { 1 }
F = { 7 }`);
check("Estado solo sucesor: 7 entra en Q", successorOnly.Q.indexOf("7") !== -1, format(successorOnly.Q));
check("Estado solo sucesor: N(1,7) existe", successorOnly.Nnombres.indexOf("N(1,7)") !== -1);
checkProductions("Estado solo sucesor: R1 produce N(1,7) → a", successorOnly, 1, ["N(1,7) → a"]);
checkProductions("Estado solo sucesor: R5 produce Σ → N(1,7)", successorOnly, 5, ["Σ → N(1,7)"]);

const readWithoutWrite = build(`1] scan (a,2)
2] read (a,1)
I = { 1 }
F = { 1 }`);
check("Read sin write previo: el APD es propio", readWithoutWrite.proper === true);
check("Read sin write previo: R3 y R4 no se aplican", readWithoutWrite.counts[3] === 0 && readWithoutWrite.counts[4] === 0);
checkProductions("Read sin write previo: R5 se aplica", readWithoutWrite, 5, ["Σ → N(1,1)"]);
checkProductions("Read sin write previo: R6 se aplica", readWithoutWrite, 6, ["Σ → λ"]);

const noInitial = build(`1] scan (a,1)
F = { 1 }`);
check("Sin I: B queda vacío", noInitial.B.length === 0);
check("Sin I: N queda vacío", noInitial.N.length === 0);
checkNoApply("Sin I: R2 no se aplica por B vacío", noInitial, 2, "no hay estados en B");
check("Sin I: no hay producciones", noInitial.total === 0);

const emptyScan = build(`1] scan
I = { 1 }
F = { 1 }`);
check("Scan sin alternativas: R1 no se aplica", emptyScan.reglas[1].aplica === false);
checkNoApply("Scan sin alternativas: R2 avisa que no hay alternativas", emptyScan, 2, "no tienen alternativas");
check("Scan sin alternativas: R5 y R6 sí se aplican", emptyScan.counts[5] === 1 && emptyScan.counts[6] === 1);

// ---------------------------------------------------------------------
section("L(M) = L(G) para longitud ≤ 5");

function isNonterminal(symbol) {
  return symbol === "Σ" || symbol.indexOf("N(") === 0;
}

/**
 * Reconocedor de GLC por punto fijo: calcula, para cada subcadena, el
 * conjunto de no terminales que la derivan. Sirve para producciones
 * unitarias (R4, R5), binarias (R3) y mixtas no terminal + terminal (R2).
 */
function recognize(productions, word) {
  const n = word.length;

  if (n === 0) {
    return productions.some(
      (production) => production.lhs === "Σ" && production.rhs.length === 0
    );
  }

  const table = [];
  for (let i = 0; i <= n; i++) {
    const row = [];
    for (let j = 0; j <= n; j++) {
      row.push(new Set());
    }
    table.push(row);
  }

  function matches(symbol, i, j) {
    if (isNonterminal(symbol)) {
      return table[i][j].has(symbol);
    }
    return j === i + 1 && word.charAt(i) === symbol;
  }

  let changed = true;
  while (changed) {
    changed = false;

    productions.forEach((production) => {
      if (production.rhs.length === 1) {
        const symbol = production.rhs[0];

        if (isNonterminal(symbol)) {
          for (let i = 0; i < n; i++) {
            for (let j = i + 1; j <= n; j++) {
              if (table[i][j].has(symbol) && !table[i][j].has(production.lhs)) {
                table[i][j].add(production.lhs);
                changed = true;
              }
            }
          }
        } else {
          for (let i = 0; i < n; i++) {
            if (word.charAt(i) === symbol && !table[i][i + 1].has(production.lhs)) {
              table[i][i + 1].add(production.lhs);
              changed = true;
            }
          }
        }
      } else if (production.rhs.length === 2) {
        for (let i = 0; i < n; i++) {
          for (let j = i + 2; j <= n; j++) {
            for (let k = i + 1; k < j; k++) {
              if (
                matches(production.rhs[0], i, k) &&
                matches(production.rhs[1], k, j) &&
                !table[i][j].has(production.lhs)
              ) {
                table[i][j].add(production.lhs);
                changed = true;
              }
            }
          }
        }
      }
    });
  }

  return table[0][n].has("Σ");
}

function words(alphabet, maxLength) {
  const result = [];

  function generate(prefix, depth) {
    result.push(prefix);
    if (depth >= maxLength) {
      return;
    }
    alphabet.forEach((symbol) => generate(prefix + symbol, depth + 1));
  }

  generate("", 0);
  return result;
}

function checkLanguage(name, text, alphabet, maxLength) {
  const model = PDAParser.parseProgram(text);
  const result = APDGLC.buildGrammar(model);
  const mismatches = [];

  words(alphabet, maxLength).forEach((word) => {
    const inPda = PDASimulator.simulate(model, word).accepted;
    const inGrammar = recognize(result.productions, word);
    if (inPda !== inGrammar) {
      mismatches.push({ word: word, pda: inPda, glc: inGrammar });
    }
  });

  check(
    `${name}: L(M) = L(G) para longitud ≤ ${maxLength}`,
    mismatches.length === 0,
    format(mismatches.slice(0, 5))
  );
}

checkLanguage("M_dp", MDP, ["(", ")", "[", "]"], 5);
checkLanguage("M_cm", MCM, ["a", "b", "c"], 5);
checkLanguage("M_mi", MMI, ["a", "b"], 5);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
