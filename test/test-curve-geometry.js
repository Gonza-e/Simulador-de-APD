const { curveFromHandle, handlePosition } = require("../js/compartido/curve-geometry.js");

let passed = 0;
let failed = 0;
function check(name, cond, extra) {
  if (cond) { passed++; console.log(`  OK  ${name}`); }
  else { failed++; console.log(`FALLA  ${name}`); if (extra) console.log("       " + extra); }
}
function section(t) { console.log("\n=== " + t + " ==="); }
function approx(a, b, eps = 1e-6) {
  return Math.abs(a - b) < eps;
}

const A = { x: 0, y: 0 };
const B = { x: 100, y: 0 }; // línea horizontal, para que el cálculo sea fácil de razonar a mano

// -------------------------------------------------------------------
section("handlePosition — casos básicos sobre una línea horizontal A(0,0)-B(100,0)");

let p = handlePosition(A, B, 20, 0.5);
check("Con weight=0.5, el handle queda a mitad de camino en X", approx(p.x, 50));
check("Con distance=20, el handle se desplaza en Y (perpendicular a la línea horizontal)", Math.abs(p.y) > 0);
check("El desplazamiento en Y es proporcional a la distancia (20)", approx(Math.abs(p.y), 20));

const pPos = handlePosition(A, B, 20, 0.5);
const pNeg = handlePosition(A, B, -20, 0.5);
check("distance=20 y distance=-20 dan lados físicamente opuestos", Math.sign(pPos.y) === -Math.sign(pNeg.y));

p = handlePosition(A, B, 0, 0.5);
check("Con distance=0, el handle cae exactamente sobre la línea recta (Y=0)", approx(p.y, 0));
check("Con distance=0 y weight=0.5, el handle está en el punto medio (50,0)", approx(p.x, 50) && approx(p.y, 0));

// -------------------------------------------------------------------
section("curveFromHandle — casos básicos");

let c = curveFromHandle(A, B, { x: 50, y: 20 });
check("Handle en (50,20): weight ≈ 0.5 (está a mitad de camino en X)", approx(c.controlPointWeight, 0.5, 0.01));
check("Handle en (50,20): distance tiene magnitud ≈ 20", approx(Math.abs(c.controlPointDistance), 20, 0.5));

c = curveFromHandle(A, B, { x: 50, y: 0 });
check("Handle exactamente sobre la línea recta: distance ≈ 0", approx(c.controlPointDistance, 0, 1e-6));

c = curveFromHandle(A, B, { x: 25, y: 10 });
check("Handle más cerca del origen: weight < 0.5", c.controlPointWeight < 0.5);

c = curveFromHandle(A, B, { x: 75, y: 10 });
check("Handle más cerca del destino: weight > 0.5", c.controlPointWeight > 0.5);

// -------------------------------------------------------------------
section("Clamping: el handle nunca puede quedar pegado exactamente a un nodo");

c = curveFromHandle(A, B, { x: -500, y: 5 });
check("weight se clampea a un mínimo > 0, no llega a 0", c.controlPointWeight > 0 && c.controlPointWeight < 0.2);

c = curveFromHandle(A, B, { x: 5000, y: 5 });
check("weight se clampea a un máximo < 1, no llega a 1", c.controlPointWeight < 1 && c.controlPointWeight > 0.8);

// -------------------------------------------------------------------
section("Round-trip: handlePosition(curveFromHandle(p)) ≈ p (ida y vuelta consistente)");

[
  { x: 30, y: 15 },
  { x: 60, y: -25 },
  { x: 50, y: 0 },
  { x: 45, y: 8 },
].forEach((handlePos) => {
  const curve = curveFromHandle(A, B, handlePos);
  const rebuilt = handlePosition(A, B, curve.controlPointDistance, curve.controlPointWeight);
  check(
    `Handle (${handlePos.x},${handlePos.y}) -> curva -> reconstruido ≈ original`,
    approx(rebuilt.x, handlePos.x, 0.5) && approx(rebuilt.y, handlePos.y, 0.5),
    `reconstruido=(${rebuilt.x.toFixed(2)},${rebuilt.y.toFixed(2)})`
  );
});

// -------------------------------------------------------------------
section("Round-trip inverso: curveFromHandle(handlePosition(d,w)) ≈ (d,w)");

[
  { d: 30, w: 0.3 },
  { d: -40, w: 0.7 },
  { d: 15, w: 0.5 },
].forEach(({ d, w }) => {
  const pos = handlePosition(A, B, d, w);
  const rebuilt = curveFromHandle(A, B, pos);
  check(
    `distance=${d}, weight=${w} -> handle -> reconstruido ≈ original`,
    approx(rebuilt.controlPointDistance, d, 0.01) && approx(rebuilt.controlPointWeight, w, 0.01),
    `reconstruido=(${rebuilt.controlPointDistance.toFixed(3)},${rebuilt.controlPointWeight.toFixed(3)})`
  );
});

// -------------------------------------------------------------------
section("Funciona igual con líneas en otros ángulos (no sólo horizontales)");

const C = { x: 0, y: 0 };
const D = { x: 60, y: 80 }; // línea diagonal, longitud 100 (3-4-5 escalado)

const curveDiag = curveFromHandle(C, D, { x: 30, y: 40 }); // punto medio exacto de la línea
check("Sobre la línea diagonal exacta, distance ≈ 0", approx(curveDiag.controlPointDistance, 0, 1e-6));
check("Sobre el punto medio, weight ≈ 0.5", approx(curveDiag.controlPointWeight, 0.5, 0.01));

const offDiagHandle = { x: 30 + 10, y: 40 };
const curveOffDiag = curveFromHandle(C, D, offDiagHandle);
check("Desplazado de la línea diagonal, distance != 0", Math.abs(curveOffDiag.controlPointDistance) > 1);
const rebuiltDiag = handlePosition(C, D, curveOffDiag.controlPointDistance, curveOffDiag.controlPointWeight);
check(
  "Round-trip también funciona en diagonal",
  approx(rebuiltDiag.x, offDiagHandle.x, 0.5) && approx(rebuiltDiag.y, offDiagHandle.y, 0.5)
);

// -------------------------------------------------------------------
section("Caso degenerado: los dos nodos en la misma posición");

const same = { x: 10, y: 10 };
const curveDegenerate = curveFromHandle(same, same, { x: 50, y: 50 });
check("No explota con longitud 0; devuelve distance=0", curveDegenerate.controlPointDistance === 0);
check("No explota con longitud 0; devuelve weight=0.5", curveDegenerate.controlPointWeight === 0.5);

// -------------------------------------------------------------------
console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
