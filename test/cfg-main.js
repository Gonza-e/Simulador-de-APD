/**
 * Smoke test de integración de glc.html + cfg-main.js.
 *
 * Carga el HTML real con jsdom y ejercita las tres pestañas, el encadenado
 * entre pasos y el autómata M(G) dibujado como SVG.
 */
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");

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

const htmlPath = path.join(__dirname, "..", "glc.html");
const html = fs.readFileSync(htmlPath, "utf8");
const dom = new JSDOM(html, { url: "http://localhost/", pretendToBeVisual: true });
const document = dom.window.document;

let alertCalled = false;
dom.window.alert = function () {
  alertCalled = true;
};

function click(element) {
  element.dispatchEvent(
    new dom.window.Event("click", { bubbles: true })
  );
}

function keydown(element, key) {
  element.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", { key: key, bubbles: true })
  );
}

const CFGMain = require("../js/gramaticas-libres-contexto/cfg-main.js");
const app = CFGMain.initApp({ document });

const tabButtons = document.querySelectorAll("[data-tab]");
const panelUseless = document.getElementById("panel-useless");
const panelLambda = document.getElementById("panel-lambda");
const panelNongen = document.getElementById("panel-nongen");

// -------------------------------------------------------------------
section("Estado inicial");

check("Hay tres pestañas", tabButtons.length === 3);
check(
  "La pestaña 1 arranca activa",
  document.getElementById("tab-useless").getAttribute("aria-selected") === "true" &&
    document.getElementById("tab-useless").classList.contains("glc-tab-active")
);
check(
  "Sólo el panel 1 está visible",
  panelUseless.hidden === false &&
    panelLambda.hidden === true &&
    panelNongen.hidden === true
);
check("El ejemplo de inútiles quedó resuelto", document.getElementById("useless-results").hidden === false);
check(
  "La tabla de inútiles tiene 6 filas",
  document.querySelectorAll("#useless-table tbody tr").length === 6
);

const uselessTableText = document.getElementById("useless-table").textContent;
check(
  "S → a se marcó como T1",
  uselessTableText.indexOf("S → a") !== -1 &&
    uselessTableText.indexOf("T1") !== -1,
  uselessTableText
);
check(
  "Σ → S se marcó como T2 y Σ1",
  uselessTableText.indexOf("Σ → S") !== -1 &&
    uselessTableText.indexOf("T2") !== -1 &&
    uselessTableText.indexOf("Σ1") !== -1,
  uselessTableText
);
check(
  "La gramática resultante es Σ→S; S→aS|a",
  document.getElementById("useless-final").textContent.indexOf(
    "Σ → S\nS → aS | a"
  ) !== -1,
  document.getElementById("useless-final").textContent
);
check(
  "Se muestra un mensaje de gramática válida",
  document.querySelectorAll("#useless-messages .pda-msg-ok").length > 0
);
check(
  "Se avisa que A no tiene producciones",
  document.getElementById("useless-messages").textContent.indexOf(
    "no tiene producciones"
  ) !== -1,
  document.getElementById("useless-messages").textContent
);

// -------------------------------------------------------------------
section("Pestaña λ");

click(document.getElementById("tab-lambda"));
check(
  "Al hacer clic en la pestaña 2, se muestra su panel",
  panelLambda.hidden === false && panelUseless.hidden === true
);
check("La pestaña 2 queda seleccionada", app.getActiveTab() === "lambda");

click(document.getElementById("lambda-load"));
check("El ejemplo λ quedó resuelto", document.getElementById("lambda-results").hidden === false);
check(
  "Se muestran ANUL1 y ANUL4",
  document.getElementById("lambda-anul").textContent.indexOf("ANUL1") !== -1 &&
    document.getElementById("lambda-anul").textContent.indexOf("ANUL4") !== -1,
  document.getElementById("lambda-anul").textContent
);
check(
  "La tabla de expansiones tiene 8 filas",
  document.querySelectorAll("#lambda-table tbody tr").length === 8
);
check(
  "La gramática final coincide con el apunte",
  document.getElementById("lambda-final").textContent.indexOf(
    "Σ → ABb | Ab | Bb | b | ABC | AB | AC | BC | A | B | C | λ"
  ) !== -1,
  document.getElementById("lambda-final").textContent
);
check(
  "Se muestra el aviso de producciones no generativas",
  document.querySelectorAll("#lambda-messages .pda-msg-warning").length > 0
);
check(
  "El botón 'Usar en no generativas' está habilitado",
  document.getElementById("lambda-next").disabled === false
);

// -------------------------------------------------------------------
section("Pasar el resultado al paso siguiente");

click(document.getElementById("lambda-next"));
check(
  "Se activa la pestaña 3",
  app.getActiveTab() === "nongen" && panelNongen.hidden === false
);
check(
  "La gramática del paso λ se copió al editor de la pestaña 3",
  document.getElementById("nongen-grammar").value.indexOf(
    "Σ → ABb | Ab | Bb | b | ABC | AB | AC | BC | A | B | C | λ"
  ) !== -1,
  document.getElementById("nongen-grammar").value
);
check(
  "La pestaña 3 resolvió la gramática automáticamente",
  document.getElementById("nongen-results").hidden === false,
  document.getElementById("nongen-messages").textContent
);
check(
  "El mensaje indica que la gramática viene del paso anterior",
  document.getElementById("nongen-messages").textContent.indexOf(
    "paso anterior"
  ) !== -1,
  document.getElementById("nongen-messages").textContent
);
const nongenResult = app.steps.nongen.getLastResult();
check(
  "El resultado de no-generativas es válido y accesible",
  nongenResult !== null && nongenResult.ok === true,
  nongenResult ? JSON.stringify(nongenResult.errors) : "null"
);
check(
  "El resultado de λ conserva Q = { A, B, C } (por C → A y C → B)",
  nongenResult !== null && nongenResult.Q.join(",") === "A,B,C",
  nongenResult ? JSON.stringify(nongenResult.Q) : "null"
);
check(
  "La regla 1 conserva Σ → b y Σ → λ",
  nongenResult !== null &&
    nongenResult.rule1.length === 2 &&
    nongenResult.rule1.every(
      (production) =>
        production.lhs === "Σ" &&
        (production.rhs.length === 0 || production.rhs.join("") === "b")
    ),
  nongenResult
    ? nongenResult.rule1
        .map((production) => production.lhs + " → " + production.rhs.join(""))
        .join(", ")
    : "null"
);
check(
  "El botón 'Usar en inútiles' está habilitado",
  document.getElementById("nongen-next").disabled === false
);

// -------------------------------------------------------------------
section("Navegación por teclado");

const tabUseless = document.getElementById("tab-useless");
tabUseless.focus();
keydown(tabUseless, "ArrowRight");
check(
  "ArrowRight pasa a la pestaña 2",
  app.getActiveTab() === "lambda" && panelLambda.hidden === false
);
keydown(document.getElementById("tab-lambda"), "ArrowLeft");
check(
  "ArrowLeft vuelve a la pestaña 1",
  app.getActiveTab() === "useless" && panelUseless.hidden === false
);

// -------------------------------------------------------------------
section("Errores de gramática en el panel (sin alert)");

document.getElementById("useless-grammar").value = "Σ → S\nS AB";
click(document.getElementById("useless-solve"));
check("No se llamó a alert()", alertCalled === false);
check(
  "Se muestra un error en el panel",
  document.querySelectorAll("#useless-messages .pda-msg-error").length > 0
);
check(
  "El error indica la línea 2",
  document.getElementById("useless-messages").textContent.indexOf("Línea 2") !== -1,
  document.getElementById("useless-messages").textContent
);
check(
  "Los resultados viejos se ocultan",
  document.getElementById("useless-results").hidden === true
);

// -------------------------------------------------------------------
section("Caso borde: Σ ∉ N_T desde la UI");

document.getElementById("useless-grammar").value = "Σ → AB\nA → a";
click(document.getElementById("useless-solve"));
check(
  "Se muestra el aviso de lenguaje vacío",
  document.getElementById("useless-messages").textContent.indexOf("Σ ∉ N_T") !== -1,
  document.getElementById("useless-messages").textContent
);
check(
  "La gramática resultante está vacía",
  document.getElementById("useless-final").textContent.indexOf("Sin producciones") !== -1,
  document.getElementById("useless-final").textContent
);

// -------------------------------------------------------------------
section("El botón de siguiente paso se deshabilita con errores");

click(document.getElementById("tab-lambda"));
document.getElementById("lambda-grammar").value = "Σ → S\nS AB";
click(document.getElementById("lambda-solve"));
check(
  "Con gramática inválida, el botón queda deshabilitado",
  document.getElementById("lambda-next").disabled === true
);
check(
  "No se llamó a alert() en la pestaña λ",
  alertCalled === false
);

click(document.getElementById("lambda-load"));
check(
  "Al cargar el ejemplo válido, el botón se habilita",
  document.getElementById("lambda-next").disabled === false
);
check(
  "El ejemplo λ vuelve a resolverse",
  document.getElementById("lambda-results").hidden === false
);

// -------------------------------------------------------------------
section("El ejemplo de la pestaña 3 se puede cargar y resolver");

click(document.getElementById("tab-nongen"));
click(document.getElementById("nongen-load"));
check(
  "El ejemplo de no generativas se carga en el editor",
  document.getElementById("nongen-grammar").value.indexOf("Σ → A | B") !== -1
);
check(
  "El ejemplo de no generativas quedó resuelto",
  document.getElementById("nongen-results").hidden === false,
  document.getElementById("nongen-messages").textContent
);
const nongenExample = app.steps.nongen.getLastResult();
check(
  "Q = { A, B, C }",
  nongenExample !== null && nongenExample.Q.join(",") === "A,B,C",
  nongenExample ? JSON.stringify(nongenExample.Q) : "null"
);
check(
  "I = { A, B } y F = { A, C }",
  nongenExample !== null &&
    nongenExample.I.join(",") === "A,B" &&
    nongenExample.F.join(",") === "A,C",
  nongenExample
    ? JSON.stringify({ I: nongenExample.I, F: nongenExample.F })
    : "null"
);
check(
  "Se dibuja el autómata M(G) como SVG",
  document.querySelectorAll("#nongen-automaton svg.glc-automaton-svg")
    .length === 1,
  document.getElementById("nongen-automaton").innerHTML.slice(0, 200)
);
check(
  "El SVG tiene un nodo por cada estado de Q",
  document.querySelectorAll("#nongen-automaton .glc-state").length === 3,
  String(document.querySelectorAll("#nongen-automaton .glc-state").length)
);
check(
  "Se generan los caminos simples del ejemplo dorado",
  document.getElementById("nongen-paths").textContent.indexOf("[AA]") !== -1 &&
    document.getElementById("nongen-paths").textContent.indexOf("[ABC]") !== -1 &&
    document.getElementById("nongen-paths").textContent.indexOf("[BC]") !== -1,
  document.getElementById("nongen-paths").textContent
);
check(
  "La regla 1 no conserva producciones en el ejemplo dorado",
  nongenExample !== null && nongenExample.rule1.length === 0,
  nongenExample ? String(nongenExample.rule1.length) : "null"
);
check(
  "La regla 2 muestra una fila por producción generativa",
  document.querySelectorAll("#nongen-rule2 tbody tr").length === 5,
  String(document.querySelectorAll("#nongen-rule2 tbody tr").length)
);
check(
  "La gramática resultante incluye los símbolos compuestos",
  document.getElementById("nongen-final").textContent.indexOf("[AA]") !== -1 &&
    document.getElementById("nongen-final").textContent.indexOf("[ABC]") !== -1,
  document.getElementById("nongen-final").textContent
);

click(document.getElementById("nongen-next"));
check(
  "El botón 'Usar en inútiles' activa la pestaña 1",
  app.getActiveTab() === "useless" && panelUseless.hidden === false
);
check(
  "La gramática resultante se copió al editor de inútiles",
  document.getElementById("useless-grammar").value.indexOf("[ABC]") !== -1,
  document.getElementById("useless-grammar").value
);
check(
  "La pestaña 1 resolvió la gramática recibida",
  document.getElementById("useless-results").hidden === false,
  document.getElementById("useless-messages").textContent
);

// -------------------------------------------------------------------
section("Autómata M(G): los no terminales iniciales y Q se ven en el SVG");

function svgStateLabels(selector) {
  return Array.from(document.querySelectorAll(selector)).map(function (node) {
    return node.querySelector(".glc-state-label").textContent;
  });
}

click(document.getElementById("tab-nongen"));
document.getElementById("nongen-grammar").value = `Σ → S
S → 0S | T1 | Y
T → X
X → 0S | Y | 1
Y → X`;
click(document.getElementById("nongen-solve"));

const user1Ui = app.steps.nongen.getLastResult();
check(
  "Gramática 1: T queda en I porque aparece con contexto en S → T1",
  user1Ui !== null && user1Ui.I.join(",") === "S,T",
  user1Ui ? JSON.stringify(user1Ui.I) : "null"
);
check(
  "Gramática 1: el SVG marca S y T como estados iniciales",
  svgStateLabels("#nongen-automaton .glc-state-initial").sort().join(",") ===
    "S,T",
  svgStateLabels("#nongen-automaton .glc-state-initial").join(",")
);
check(
  "Gramática 1: el SVG muestra los cuatro estados de Q",
  svgStateLabels("#nongen-automaton .glc-state").sort().join(",") ===
    "S,T,X,Y",
  svgStateLabels("#nongen-automaton .glc-state").join(",")
);

document.getElementById("nongen-grammar").value = `Σ → A | Y
A → B | BaT | b
B → C | aBa
C → A | Aa
T → a
Y → Y | 1 | Z
Z → AY`;
click(document.getElementById("nongen-solve"));

const user2Ui = app.steps.nongen.getLastResult();
check(
  "Gramática 2: Q no incluye a T",
  user2Ui !== null && user2Ui.Q.join(",") === "A,B,C,Y,Z",
  user2Ui ? JSON.stringify(user2Ui.Q) : "null"
);
check(
  "Gramática 2: I = { A, B, Y } y el SVG los marca como iniciales",
  user2Ui !== null &&
    user2Ui.I.join(",") === "A,B,Y" &&
    svgStateLabels("#nongen-automaton .glc-state-initial").sort().join(",") ===
      "A,B,Y",
  user2Ui
    ? JSON.stringify({
        I: user2Ui.I,
        svg: svgStateLabels("#nongen-automaton .glc-state-initial"),
      })
    : "null"
);
check(
  "Gramática 2: T no aparece como estado del autómata",
  svgStateLabels("#nongen-automaton .glc-state").indexOf("T") === -1,
  svgStateLabels("#nongen-automaton .glc-state").join(",")
);
check(
  "Gramática 2: T → a se conserva y no se genera [TT]",
  user2Ui !== null &&
    user2Ui.rule1.some(
      (production) =>
        production.lhs === "T" && production.rhs.join("") === "a"
    ) &&
    document.getElementById("nongen-final").textContent.indexOf("[TT]") === -1,
  user2Ui
    ? document.getElementById("nongen-rule1").textContent
    : "null"
);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
