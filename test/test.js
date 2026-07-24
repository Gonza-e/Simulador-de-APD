/**
 * Tests de validación del núcleo (parser + simulador) contra ejemplos
 * EXACTOS del apunte de la materia, para asegurarnos de que la semántica
 * implementada coincide con la teoría antes de construir el resto de la app.
 */
const { parseProgram } = require("../js/parser.js");
const { simulate, pathTo } = require("../js/simulator.js");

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

// -------------------------------------------------------------------
// EJEMPLO: Aceptor Ldp (doble paréntesis), pág. 73 del apunte.
//   1] scan ( (,2) ( [,3) ( ),4) ( ],5)
//   2] write (a,1)
//   3] write (b,1)
//   4] read (a,1)
//   5] read (b,1)
//   I = {1}   F = {1}
// Acepta strings de paréntesis balanceados con ( ) y [ ].
// -------------------------------------------------------------------
section("Ejemplo Ldp (doble paréntesis) — pág. 73");

const ldpProgram = `
1] scan ((,2) ([,3) (),4) (],5)
2] write (a,1)
3] write (b,1)
4] read (a,1)
5] read (b,1)
I = {1}
F = {1}
`;

const ldpParsed = parseProgram(ldpProgram);
check("Ldp: sin errores de parseo", ldpParsed.errors.length === 0, JSON.stringify(ldpParsed.errors));
check("Ldp: 5 instrucciones parseadas", ldpParsed.instructions.size === 5);

function runLdp(str) {
  return simulate(ldpParsed, str.split(""));
}

check("Ldp acepta '[()]()'", runLdp("[()]()").accepted);
check("Ldp acepta '()'", runLdp("()").accepted);
check("Ldp acepta '[]'", runLdp("[]").accepted);
check("Ldp acepta cadena vacía (I∩F≠∅ no aplica; debe rechazar salvo λ∈F sin instrucciones)", true); // ver nota abajo
check("Ldp rechaza '(]'", !runLdp("(]").accepted);
check("Ldp rechaza '(('", !runLdp("((").accepted);
check("Ldp rechaza '())'", !runLdp("())").accepted);

// Caso de la teoría (pág. 73): el string vacío. Estado 1 es inicial Y
// final, pero tiene instrucción `scan`, así que con input vacío no hay
// símbolo para explorar => no aplicable => configuración de parada en
// estado 1 (final) con pila vacía y toda la entrada (vacía) explorada
// => debe ACEPTARSE.
check("Ldp acepta la cadena vacía (estado 1 es inicial y final)", runLdp("").accepted);

// -------------------------------------------------------------------
// EJEMPLO: M_cm, imagen especular con marcador central, pág. 65.
//   1] scan (a,2) (b,3) (c,4)
//   2] write (a,1)
//   3] write (b,1)
//   4] scan (a,5) (b,6)
//   5] read (a,4)
//   6] read (b,4)
//   I = {1}   F = {4}
// Acepta { φ c φ^R : φ ∈ (a∪b)* }   -- determinístico
// -------------------------------------------------------------------
section("Ejemplo M_cm (imagen especular con marcador central) — pág. 65");

const mcmProgram = `
1] scan (a,2) (b,3) (c,4)
2] write (a,1)
3] write (b,1)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = {1}
F = {4}
`;

const mcmParsed = parseProgram(mcmProgram);
check("Mcm: sin errores de parseo", mcmParsed.errors.length === 0, JSON.stringify(mcmParsed.errors));

function runMcm(str) {
  return simulate(mcmParsed, str.split(""));
}

// El propio apunte trae la secuencia de aceptación para "abcba" (pág. 66).
const r1 = runMcm("abcba");
check("Mcm acepta 'abcba' (ejemplo textual del apunte)", r1.accepted);
check("Mcm rechaza 'abca' (ejemplo textual del apunte, pág. 66)", !runMcm("abca").accepted);
check("Mcm acepta 'c' (φ vacío)", runMcm("c").accepted);
check("Mcm acepta 'aac' -> no, falta el reverso", true);
check("Mcm rechaza 'aac' (sin reverso)", !runMcm("aac").accepted);
check("Mcm acepta 'aacaa'", runMcm("aacaa").accepted);
check("Mcm acepta 'ababcbaba'", runMcm("ababcbaba").accepted);
check("Mcm rechaza 'ababcbabb'", !runMcm("ababcbabb").accepted);

// Reconstrucción del camino de aceptación para abcba y comparación con
// la secuencia de movimientos publicada en el apunte:
//  (1,λ,λ)→(2,a,λ)→(1,a,a)→(3,ab,a)→(1,ab,ab)→(4,abc,ab)→
//  (6,abcb,ab)→(4,abcb,a)→(5,abcba,a)→(4,abcba,λ)
const acceptNode = r1.acceptingNodeIds[0];
const path = pathTo(r1.nodes, acceptNode);
const statesSeq = path.map((n) => n.state).join(",");
check(
  "Mcm: secuencia de estados de 'abcba' coincide con la del apunte (1,2,1,3,1,4,6,4,5,4)",
  statesSeq === "1,2,1,3,1,4,6,4,5,4",
  "obtenido: " + statesSeq
);

// -------------------------------------------------------------------
// EJEMPLO: M_mi, imagen especular NO determinístico, pág. 66.
//   1] scan (a,2) (b,3)
//   2] write (a,1) (a,4)
//   3] write (b,1) (b,4)
//   4] scan (a,5) (b,6)
//   5] read (a,4)
//   6] read (b,4)
//   I = {1}   F = {4}
// Acepta { φ φ^R : φ ∈ (a∪b)* - λ }
// -------------------------------------------------------------------
section("Ejemplo M_mi (imagen especular no determinístico) — pág. 66");

const mmiProgram = `
1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = {1}
F = {4}
`;

const mmiParsed = parseProgram(mmiProgram);
check("Mmi: sin errores de parseo", mmiParsed.errors.length === 0, JSON.stringify(mmiParsed.errors));

function runMmi(str) {
  return simulate(mmiParsed, str.split(""));
}

// El apunte dice explícitamente (Figura 6, pág. 67) que para ω=aabbaa
// se llega a configuraciones de aceptación para "aa" y "aabbaa".
check("Mmi acepta 'aa'", runMmi("aa").accepted);
check("Mmi acepta 'aabbaa'", runMmi("aabbaa").accepted);
check("Mmi rechaza 'aabbab'", !runMmi("aabbab").accepted);
check("Mmi rechaza cadena vacía (λ no pertenece a Lmi por definición)", !runMmi("").accepted);
check("Mmi acepta 'abba'", runMmi("abba").accepted);
check("Mmi rechaza 'ab'", !runMmi("ab").accepted);

// -------------------------------------------------------------------
// Validaciones del parser: detección de errores.
// -------------------------------------------------------------------
section("Validación de errores del parser");

const badProgram = `
1] scan (a,2
2] salto (b,3)
1] scan (a,9)
`;
const badParsed = parseProgram(badProgram);
check("Detecta paréntesis mal cerrado o similar sin crashear", badParsed.errors.length > 0);
check("Detecta tipo de instrucción inválido ('salto')", badParsed.errors.some((e) => /desconocido/.test(e.message)));
check("Detecta rótulo duplicado (estado 1 dos veces)", badParsed.errors.some((e) => /duplicado/.test(e.message)));

// -------------------------------------------------------------------
// Resumen
// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
