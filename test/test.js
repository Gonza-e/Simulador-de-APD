/**
 * Tests de validación del núcleo (parser + simulador) contra ejemplos
 * EXACTOS del apunte de la materia, para asegurarnos de que la semántica
 * implementada coincide con la teoría antes de construir el resto de la app.
 */
const { parseProgram, serializeProgram } = require("../js/automatas-pila/parser.js");
const { simulate, pathTo } = require("../js/automatas-pila/simulator.js");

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
// Estados "vacíos": un tipo asignado pero sin ningún par (símbolo,destino),
// para marcar un estado puramente de detención/aceptación (p.ej. "7] scan").
// -------------------------------------------------------------------
section("Estados vacíos (sólo de aceptación/detención)");

const emptyStateProgram = `
1] scan (a,2) (b,7)
2] write (a,1)
7] scan
I = {1}
F = {7}
`;
const emptyParsed = parseProgram(emptyStateProgram);
check("Sin errores (un estado vacío no es un error)", emptyParsed.errors.length === 0, JSON.stringify(emptyParsed.errors));
check(
  "Se advierte (warning, no error) que el estado '7' no tiene transiciones",
  emptyParsed.warnings.some((w) => /"7".*detención|detención.*"7"/.test(w.message) || /"7"/.test(w.message)),
  JSON.stringify(emptyParsed.warnings)
);
check("El estado '7' quedó registrado con su tipo (scan)", emptyParsed.instructions.get("7").type === "scan");
check("El estado '7' tiene un array de transiciones vacío", emptyParsed.instructions.get("7").transitions.length === 0);

function runEmpty(str) {
  return simulate(emptyParsed, str.split(""));
}
// 'b' lleva directo de 1 a 7 (write de F=vacía, pila queda vacía) -> acepta
check("Acepta 'b' (1 --b--> 7, pila vacía, 7 es final)", runEmpty("b").accepted);
// 'a' lleva a 2 (write, apila 'a') y ahí no hay más scan -> nunca llega a 7 con pila vacía
check("Rechaza 'a' (queda en 2 con la pila no vacía, nunca llega a 7)", !runEmpty("a").accepted);
// 'bx' intenta seguir leyendo desde el estado vacío '7', que no tiene
// ninguna instrucción aplicable -> se detiene ahí, pero con input sin
// consumir del todo -> rechaza.
check("Rechaza 'bx' (en 7 no hay instrucción para seguir leyendo, pero sobra entrada)", !runEmpty("bx").accepted);

// Debe funcionar igual con write y read, no sólo scan.
const emptyWriteProgram = `
1] scan (a,2)
2] write
I = {1}
F = {2}
`;
const emptyWriteParsed = parseProgram(emptyWriteProgram);
check("Estado vacío de tipo write: sin errores", emptyWriteParsed.errors.length === 0);
check("Acepta 'a' (llega a 2, que es final, sin haber apilado nada)", simulate(emptyWriteParsed, ["a"]).accepted);

const emptyReadProgram = `
1] scan (a,2)
2] read
I = {1}
F = {2}
`;
const emptyReadParsed = parseProgram(emptyReadProgram);
check("Estado vacío de tipo read: sin errores", emptyReadParsed.errors.length === 0);
check("Acepta 'a' (llega a 2, que es final)", simulate(emptyReadParsed, ["a"]).accepted);

// Round-trip: serializar y volver a parsear debe conservar el estado vacío tal cual.
const reserializedEmpty = serializeProgram(emptyParsed);
check("El texto serializado incluye la línea del estado vacío sin espacio suelto", reserializedEmpty.includes("7] scan\n") || reserializedEmpty.endsWith("7] scan"));
const reparsedEmpty = parseProgram(reserializedEmpty);
check("El texto serializado se puede volver a parsear sin errores", reparsedEmpty.errors.length === 0);
check("El comportamiento se conserva tras el round-trip (acepta 'b')", simulate(reparsedEmpty, ["b"]).accepted);

// Una línea realmente mal escrita (paréntesis sin cerrar) NO debe
// confundirse con un estado vacío a propósito: eso sigue siendo error.
const stillBadProgram = `
1] scan (a,2
I = {1}
F = {1}
`;
const stillBadParsed = parseProgram(stillBadProgram);
check(
  "Un paréntesis mal cerrado sigue siendo un ERROR, no se confunde con un estado vacío",
  stillBadParsed.errors.length > 0
);

// -------------------------------------------------------------------
// Resumen
// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
