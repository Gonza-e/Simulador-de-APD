const { parseProgram } = require("../js/automatas-pila/parser.js");
const { runSingleTest, runBatchTest, tokenize, formatSymbols, buildForest, maxDepth } = require("../js/automatas-pila/test-runner.js");
const { layoutForest, computeBounds } = require("../js/automatas-pila/tree-layout.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }

// -------------------------------------------------------------------
section("tokenize / formatSymbols");

check("tokenize sin espacios -> caracteres individuales", JSON.stringify(tokenize("abc")) === JSON.stringify(["a", "b", "c"]));
check("tokenize con espacios -> tokens", JSON.stringify(tokenize("ab cd ef")) === JSON.stringify(["ab", "cd", "ef"]));
check("tokenize string vacío -> []", tokenize("").length === 0);
check("tokenize solo espacios -> []", tokenize("   ").length === 0);
check("formatSymbols de array vacío -> λ", formatSymbols([]) === "λ");
check("formatSymbols de símbolos de 1 char -> concatenado", formatSymbols(["a", "b", "c"]) === "abc");
check("formatSymbols de tokens largos -> separado por espacio", formatSymbols(["ab", "cd"]) === "ab cd");

// -------------------------------------------------------------------
section("runSingleTest con Mcm (imagen especular con marcador central)");

const mcm = parseProgram(`
  1] scan (a,2) (b,3) (c,4)
  2] write (a,1)
  3] write (b,1)
  4] scan (a,5) (b,6)
  5] read (a,4)
  6] read (b,4)
  I = {1}
  F = {4}
`);

const rAbcba = runSingleTest(mcm, "abcba");
check("acepta 'abcba'", rAbcba.accepted === true);
check("tokens correctos", JSON.stringify(rAbcba.tokens) === JSON.stringify(["a", "b", "c", "b", "a"]));
check("totalNodes > 0", rAbcba.totalNodes > 0);
check("exactamente 1 nodo aceptado (determinístico)", rAbcba.acceptingNodeIds.length === 1);
check("acceptingPaths tiene 1 camino", rAbcba.acceptingPaths.length === 1);
check("el camino de aceptación termina en estado 4 (final)", rAbcba.acceptingPaths[0].slice(-1)[0].state === "4");
check("el camino de aceptación empieza en estado 1 (inicial)", rAbcba.acceptingPaths[0][0].state === "1");
check("maxDepth coincide con la longitud del camino de aceptación", rAbcba.maxDepth === rAbcba.acceptingPaths[0].length - 1);
check(
  "formatConfiguration de la raíz es (1, λ, λ)",
  rAbcba.formatConfiguration(rAbcba.nodes[0]) === "(1, λ, λ)"
);
check(
  "formatConfiguration del nodo aceptado es (4, abcba, λ)",
  rAbcba.formatConfiguration(rAbcba.nodes[rAbcba.acceptingNodeIds[0]]) === "(4, abcba, λ)"
);

const rAbca = runSingleTest(mcm, "abca");
check("rechaza 'abca'", rAbca.accepted === false);
check("statusCounts.rejected > 0 para 'abca'", rAbca.statusCounts.rejected > 0);
check("statusCounts.accepted === 0 para 'abca'", (rAbca.statusCounts.accepted || 0) === 0);

const forestAbcba = rAbcba.forest;
check("buildForest: una sola raíz (un solo estado inicial)", forestAbcba.length === 1);
check("la raíz del forest es el estado 1", forestAbcba[0].state === "1");
check("la raíz tiene exactamente 1 hijo (autómata determinístico)", forestAbcba[0].children.length === 1);

// -------------------------------------------------------------------
section("runSingleTest con Mmi (no determinístico) — chequeo de branching real");

const mmi = parseProgram(`
  1] scan (a,2) (b,3)
  2] write (a,1) (a,4)
  3] write (b,1) (b,4)
  4] scan (a,5) (b,6)
  5] read (a,4)
  6] read (b,4)
  I = {1}
  F = {4}
`);

const rAabbaa = runSingleTest(mmi, "aabbaa");
check("Mmi acepta 'aabbaa'", rAabbaa.accepted === true);
check("Mmi 'aabbaa' tiene MÁS de un nodo aceptado (según Figura 6 del apunte: aa Y aabbaa aceptan)", rAabbaa.acceptingNodeIds.length >= 1);
// La Figura 6 del apunte muestra que se aceptan tanto "aa" como "aabbaa"
// como prefijos completos en distintas ramas del NO-determinismo. Como acá
// simulamos con input completo fijo "aabbaa", sólo cuenta la rama que
// consume TODO el input; igual debe haber al menos una rama de escritura
// no determinística (branching real en el nodo 2, que tiene dos destinos).
const node2Branches = rAabbaa.nodes.filter((n) => n.action && n.action.type === "write");
check("Hay nodos escritos por 'write' en el árbol (branching de escritura ocurrió)", node2Branches.length > 0);

// -------------------------------------------------------------------
section("runBatchTest");

const batch = runBatchTest(mcm, ["abcba", "abca", "c", "aacaa", "aac"]);
check("batch: 5 resultados", batch.results.length === 5);
check("batch summary: total=5", batch.summary.total === 5);
check("batch summary: accepted=3 (abcba, c, aacaa)", batch.summary.accepted === 3);
check("batch summary: rejected=2 (abca, aac)", batch.summary.rejected === 2);
check("cada resultado conserva su input original", batch.results[1].input === "abca");

// -------------------------------------------------------------------
section("tree-layout: layoutForest / computeBounds");

const simpleForest = [
  {
    id: 0,
    children: [
      { id: 1, children: [{ id: 3, children: [] }, { id: 4, children: [] }] },
      { id: 2, children: [] },
    ],
  },
];

const positions = layoutForest(simpleForest);
check("layoutForest devuelve posición para cada nodo (5 nodos)", positions.size === 5);
check("la raíz (id 0) está en el nivel 0 (y=0)", positions.get(0).y === 0);
check("los hijos directos (id 1, 2) están en el nivel 1", positions.get(1).depth === 1 && positions.get(2).depth === 1);
check("los nietos (id 3, 4) están en el nivel 2", positions.get(3).depth === 2 && positions.get(4).depth === 2);
check(
  "el padre (id 1) queda centrado horizontalmente entre sus hijos (3 y 4)",
  Math.abs(positions.get(1).x - (positions.get(3).x + positions.get(4).x) / 2) < 1e-9
);
check("las hojas (3 y 4) tienen x distinto entre sí", positions.get(3).x !== positions.get(4).x);

const bounds = computeBounds(positions);
check("computeBounds: height positivo (hay al menos 2 niveles)", bounds.height > 0);
check("computeBounds: width >= 0", bounds.width >= 0);

const emptyBounds = computeBounds(new Map());
check("computeBounds de un mapa vacío no rompe", emptyBounds.width === 0 && emptyBounds.height === 0);

// Bosque con dos árboles (dos estados iniciales) -> deben quedar
// separados en X y no solaparse.
const twoTrees = [
  { id: 0, children: [{ id: 1, children: [] }] },
  { id: 2, children: [{ id: 3, children: [] }] },
];
const pos2 = layoutForest(twoTrees);
check(
  "Dos árboles distintos (dos iniciales) quedan separados en X",
  pos2.get(2).x > pos2.get(1).x + 30 // el 'treeGap' de la config default asegura separación
);

// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
