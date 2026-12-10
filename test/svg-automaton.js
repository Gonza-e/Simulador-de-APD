/**
 * Tests del dibujo SVG compartido de autómatas (js/compartido/svg-automaton.js).
 *
 * Cubre el encuadre centrado (incluido el auto-bucle superior), los botones
 * de zoom, la rueda del mouse, el arrastre para moverse y el botón Centrar.
 */
const path = require("path");
const { JSDOM } = require("jsdom");
const SVGAutomaton = require(path.join(__dirname, "..", "js", "compartido", "svg-automaton.js"));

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

const dom = new JSDOM("<!doctype html><html><body><div id='host'></div></body></html>", {
  url: "http://localhost/",
});
const document = dom.window.document;

function parseViewBox(svg) {
  return svg
    .getAttribute("viewBox")
    .split(/\s+/)
    .map(function (value) {
      return Number(value);
    });
}

function near(a, b, tolerance) {
  return Math.abs(a - b) <= (tolerance === undefined ? 0.01 : tolerance);
}

function press(element, type, options) {
  element.dispatchEvent(
    new dom.window.MouseEvent(type, Object.assign({ bubbles: true }, options))
  );
}

function renderAutomaton(options) {
  const host = document.createElement("div");
  document.body.appendChild(host);
  const svg = SVGAutomaton.render(
    host,
    Object.assign(
      {
        classPrefix: "fa",
        markerId: "test-arrow",
        ariaLabel: "Autómata de prueba",
        states: ["A", "B", "C", "D"],
        initial: ["A"],
        final: ["C"],
        edges: [
          { from: "A", to: "A", label: "a" },
          { from: "A", to: "B", label: "b" },
          { from: "B", to: "C", label: "a" },
          { from: "C", to: "D", label: "b" },
        ],
      },
      options || {}
    )
  );
  return { host: host, svg: svg };
}

/* ------------------------------------------------------------------ */
section("Encuadre centrado");

const first = renderAutomaton();
const firstSvg = first.svg;
const firstBox = parseViewBox(firstSvg);

// Layout de 4 estados: 520 x 340, radio 106, estado superior en y = 64.
// El auto-bucle de A controla hasta y = 64 - 72 = -8.
check("El SVG queda dentro de un contenedor con controles", first.host.querySelector(".automaton-viewport") !== null);
check("Se dibuja un SVG con la clase pedida", firstSvg.classList.contains("fa-automaton-svg"));
check("El SVG es descendiente del contenedor", first.host.querySelector("svg.fa-automaton-svg") === firstSvg);
check("El viewBox no recorta el auto-bucle superior", firstBox[1] <= -8, "y=" + firstBox[1]);
check("El viewBox deja margen arriba del auto-bucle", firstBox[1] <= -8 - 20, "y=" + firstBox[1]);
check(
  "El contenido queda centrado horizontalmente",
  near(firstBox[0] + firstBox[2] / 2, 260, 0.5),
  "centro=" + (firstBox[0] + firstBox[2] / 2)
);
check(
  "El viewBox mantiene una relación de aspecto cómoda",
  firstBox[2] / firstBox[3] >= 1.3,
  firstBox[2] + "x" + firstBox[3]
);
check("El SVG es arrastrable", firstSvg.classList.contains("fa-automaton-zoomable"));

/* ------------------------------------------------------------------ */
section("Botones de zoom");

const controls = first.host.querySelectorAll(".automaton-zoom-btn");
check("Hay tres controles de zoom", controls.length === 3, "encontrados=" + controls.length);
check(
  "Los controles son acercar, alejar y centrar",
  controls[0].getAttribute("data-automaton-action") === "in" &&
    controls[1].getAttribute("data-automaton-action") === "out" &&
    controls[2].getAttribute("data-automaton-action") === "reset"
);

const baseWidth = firstBox[2];
press(controls[0], "click");
const zoomedIn = parseViewBox(firstSvg);
check("Acercar reduce el ancho del viewBox", zoomedIn[2] < baseWidth, zoomedIn[2] + " < " + baseWidth);
check("Acercar mantiene el centro del encuadre", near(zoomedIn[0] + zoomedIn[2] / 2, firstBox[0] + baseWidth / 2, 1));

press(controls[1], "click");
const zoomedOut = parseViewBox(firstSvg);
check("Alejar agranda el ancho del viewBox", zoomedOut[2] > zoomedIn[2]);

press(controls[2], "click");
const resetBox = parseViewBox(firstSvg);
check(
  "Centrar restablece el viewBox original",
  resetBox.every(function (value, index) {
    return near(value, firstBox[index], 0.02);
  }),
  resetBox.join(" ") + " vs " + firstBox.join(" ")
);

/* ------------------------------------------------------------------ */
section("Rueda del mouse");

firstSvg.dispatchEvent(
  new dom.window.WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    deltaY: -120,
    clientX: 100,
    clientY: 100,
  })
);
const wheeled = parseViewBox(firstSvg);
check("La rueda hacia arriba acerca el diagrama", wheeled[2] < baseWidth, wheeled[2] + " < " + baseWidth);
press(controls[2], "click");

/* ------------------------------------------------------------------ */
section("Arrastre para moverse");

press(firstSvg, "pointerdown", { clientX: 100, clientY: 100, button: 0 });
press(document, "pointermove", { clientX: 140, clientY: 120 });
press(document, "pointerup", { clientX: 140, clientY: 120 });

const panned = parseViewBox(firstSvg);
check("Arrastrar mueve el encuadre en horizontal", panned[0] < firstBox[0], "x=" + panned[0]);
check("Arrastrar mueve el encuadre verticalmente", panned[1] < firstBox[1], "y=" + panned[1]);
check("El ancho no cambia al arrastrar", near(panned[2], baseWidth, 0.02));
check("El SVG no queda marcado como arrastrándose", firstSvg.classList.contains("fa-automaton-panning") === false);

press(controls[2], "click");
check(
  "Centrar también deshace el arrastre",
  near(parseViewBox(firstSvg)[0], firstBox[0], 0.02)
);

/* ------------------------------------------------------------------ */
section("Auto-bucle único y prefijos");

const onlyLoop = renderAutomaton({
  states: ["q0"],
  initial: ["q0"],
  final: [],
  edges: [{ from: "q0", to: "q0", label: "λ", kind: "lambda" }],
});
const loopBox = parseViewBox(onlyLoop.svg);
check("Un autómata de un solo estado también se encuadra", loopBox[2] > 0 && loopBox[3] > 0);
check("El auto-bucle λ queda visible", loopBox[1] < -8, "y=" + loopBox[1]);
check("La etiqueta λ usa la clase de lambda", loopBox && onlyLoop.host.querySelectorAll(".fa-edge-label-lambda").length === 1);

const glc = renderAutomaton({ classPrefix: "glc" });
check("El prefijo glc envuelve el SVG igual", glc.host.querySelector(".glc-automaton-viewport") !== null);
check("El prefijo glc usa su propia clase de SVG", glc.host.querySelector("svg.glc-automaton-svg") !== null);

/* ------------------------------------------------------------------ */
section("Sin estados");

const emptyHost = document.createElement("div");
document.body.appendChild(emptyHost);
const empty = SVGAutomaton.render(emptyHost, { states: [] });
check("Sin estados no se dibuja nada", empty === null && emptyHost.childNodes.length === 0);

console.log(`\n${passed} pasaron, ${failed} fallaron.`);
process.exit(failed > 0 ? 1 : 0);
