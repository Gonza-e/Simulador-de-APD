/**
 * Integración de la pantalla "Formas canónicas".
 *
 * Conecta el editor, el selector de camino, el checkbox de bien conformada
 * completa, los ejemplos y el render con fc-pipeline.  No contiene lógica de
 * transformación.
 *
 * Se expone como módulo UMD: window.FCMain / require() en Node (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-grammar.js"),
      require("./fc-pipeline.js"),
      require("./fc-render.js")
    );
  } else {
    root.FCMain = factory(root.CFG, root.FCPipeline, root.FCRender);
  }
})(typeof self !== "undefined" ? self : this, function (
  CFG,
  FCPipeline,
  FCRender
) {
  "use strict";

  const EXAMPLES = [
    {
      id: "ej10",
      label: "Ej. 10 — FNC, ya bien conformada",
      path: "normal",
      text: "Σ → λ\nΣ → A\nA → ABBA\nA → a\nB → bCb\nC → c",
    },
    {
      id: "fnc-lambda",
      label: "FNC con λ y ciclo — S → (S) | SS | λ",
      path: "normal",
      text: "Σ → S\nS → (S) | SS | λ",
    },
    {
      id: "ej11",
      label: "Ej. 11 — FNG por sustitución",
      path: "standard",
      text: "Σ → A\nA → Ba | Ca\nB → Cb | CAb\nC → cC | c",
    },
    {
      id: "ej12",
      label: "Ej. 12 — recursión izquierda directa",
      path: "standard",
      text: "Σ → A\nA → AbA | a",
    },
    {
      id: "ej13",
      label: "Ej. 13 — recursión izquierda indirecta",
      path: "standard",
      text: "Σ → A\nA → Ba | a\nB → Ab",
    },
    {
      id: "ej14",
      label: "Ej. 14 — recursión con no generativas",
      path: "standard",
      text: "Σ → A\nA → AaB | B\nB → BaC | C\nC → c",
    },
    {
      id: "solo-lambda",
      label: "Caso borde — solo Σ → λ",
      path: "normal",
      text: "Σ → λ",
    },
  ];

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("FCMain.initApp necesita un document.");
    }

    const textarea = doc.getElementById("fc-grammar");
    const pathSelect = doc.getElementById("fc-path");
    const completeWrap = doc.getElementById("fc-complete-wrap");
    const complete = doc.getElementById("fc-complete");
    const exampleSelect = doc.getElementById("fc-example");
    const loadButton = doc.getElementById("fc-load");
    const solveButton = doc.getElementById("fc-solve");
    const messagesEl = doc.getElementById("fc-messages");
    const resultsEl = doc.getElementById("fc-results");

    if (
      !textarea ||
      !pathSelect ||
      !completeWrap ||
      !complete ||
      !exampleSelect ||
      !solveButton ||
      !messagesEl ||
      !resultsEl
    ) {
      throw new Error("Faltan elementos del DOM para la pantalla de formas canónicas.");
    }

    let lastResult = null;

    function clearMessages() {
      while (messagesEl.firstChild) {
        messagesEl.removeChild(messagesEl.firstChild);
      }
    }

    function addMessage(kind, text) {
      const message = doc.createElement("div");
      message.className = "pda-msg pda-msg-" + kind;
      message.textContent = text;
      messagesEl.appendChild(message);
    }

    function formatLine(line) {
      return line > 0 ? "Línea " + line + ": " : "";
    }

    function clearResults() {
      while (resultsEl.firstChild) {
        resultsEl.removeChild(resultsEl.firstChild);
      }
      resultsEl.hidden = true;
    }

    function syncPath() {
      const standard = pathSelect.value === "standard";
      completeWrap.hidden = !standard;
      if (!standard) {
        complete.checked = false;
      }
    }

    function loadExample(id) {
      const example =
        EXAMPLES.filter(function (candidate) {
          return candidate.id === id;
        })[0] || EXAMPLES[0];

      textarea.value = example.text;
      pathSelect.value = example.path;
      complete.checked = false;
      exampleSelect.value = example.id;
      syncPath();
      clearMessages();
      clearResults();
      lastResult = null;
    }

    function copyResult() {
      if (!lastResult || !lastResult.resultText) {
        addMessage("warning", "Resolvé la gramática antes de copiar el resultado.");
        return;
      }

      const text = lastResult.resultText;

      function fallback() {
        const helper = doc.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "readonly");
        helper.className = "fc-copy-helper";
        doc.body.appendChild(helper);
        helper.select();
        let copied = false;
        try {
          copied = doc.execCommand("copy");
        } catch (error) {
          copied = false;
        }
        doc.body.removeChild(helper);
        addMessage(
          copied ? "ok" : "warning",
          copied
            ? "Resultado copiado."
            : "No se pudo copiar automáticamente; seleccioná el texto del resultado."
        );
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(
          function () {
            addMessage("ok", "Resultado copiado.");
          },
          fallback
        );
      } else {
        fallback();
      }
    }

    function solve() {
      clearMessages();
      clearResults();
      lastResult = null;

      const parsed = CFG.parse(textarea.value);

      (parsed.warnings || []).forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });

      if (!parsed.ok) {
        (parsed.errors || []).forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        return null;
      }

      const result = FCPipeline.analyze(parsed, {
        path: pathSelect.value,
        completeBienConformada: complete.checked,
      });

      lastResult = result;

      (result.warnings || []).forEach(function (warning) {
        addMessage("warning", warning);
      });

      (result.errors || []).forEach(function (error) {
        addMessage("error", formatLine(error.line) + error.message);
      });

      if (result.steps && result.steps.length > 0) {
        FCRender.render(resultsEl, result);
        resultsEl.hidden = false;
      }

      if (result.truncated) {
        addMessage(
          "warning",
          "La transformación se detuvo por el tope de producciones."
        );
      }

      return result;
    }

    pathSelect.addEventListener("change", syncPath);

    exampleSelect.addEventListener("change", function () {
      loadExample(exampleSelect.value);
    });

    if (loadButton) {
      loadButton.addEventListener("click", function () {
        loadExample(exampleSelect.value);
      });
    }

    solveButton.addEventListener("click", solve);

    resultsEl.addEventListener("click", function (event) {
      const target = event.target;
      if (target && target.id === "fc-copy") {
        copyResult();
      }
    });

    textarea.addEventListener("input", function () {
      lastResult = null;
    });

    loadExample(EXAMPLES[0].id);

    return {
      solve: solve,
      loadExample: loadExample,
      getLastResult: function () {
        return lastResult;
      },
      getGrammar: function () {
        return textarea.value;
      },
      setGrammar: function (text) {
        textarea.value = text;
      },
      setPath: function (path) {
        pathSelect.value = path;
        syncPath();
      },
      EXAMPLES: EXAMPLES,
    };
  }

  return {
    initApp: initApp,
    EXAMPLES: EXAMPLES,
  };
});

// Auto-arranque sólo en el navegador.
(function (root) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }
  if (!root.FCMain || !document.getElementById("fc-grammar")) {
    return;
  }

  function start() {
    root.FCMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
