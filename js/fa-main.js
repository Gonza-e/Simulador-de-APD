/**
 * Integración de la pantalla "AEF-λ → AEFND".
 *
 * Conecta el editor con el parser, el módulo fa-lambda y el render. No
 * contiene lógica de transformación.
 *
 * Se expone como módulo UMD: window.FAMain / require() en Node (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./fa-parser.js"),
      require("./fa-lambda.js"),
      require("./fa-render.js")
    );
  } else {
    root.FAMain = factory(root.FAParser, root.FALambda, root.FARender);
  }
})(typeof self !== "undefined" ? self : this, function (
  FAParser,
  FALambda,
  FARender
) {
  "use strict";

  const EXAMPLES = {
    1: {
      title: "Ejemplo 1 — dos estados iniciales (cátedra)",
      text:
        "A, 1 -> A\n" +
        "A, λ -> B\n" +
        "B, 1 -> B\n" +
        "B, 0 -> C\n" +
        "B, λ -> C\n" +
        "C, 0 -> D\n" +
        "D, 0 -> B\n" +
        "D, λ -> B\n" +
        "I = {A, D}\n" +
        "F = {B}",
    },
    2: {
      title: "Ejemplo 2 — alfabeto a/b (cátedra)",
      text:
        "A, b -> C\n" +
        "A, λ -> B\n" +
        "B, a -> A\n" +
        "B, λ -> C\n" +
        "C, a -> D\n" +
        "C, b -> D\n" +
        "D, a -> B\n" +
        "D, λ -> B\n" +
        "I = {A}\n" +
        "F = {B, D}",
    },
    3: {
      title: "Ejemplo 3 — a*b*c* con símbolos 1, 2, 3",
      text:
        "A, 1 -> A\n" +
        "B, 2 -> B\n" +
        "C, 3 -> C\n" +
        "A, λ -> B\n" +
        "B, λ -> C\n" +
        "I = {A}\n" +
        "F = {C}",
    },
    4: {
      title: "Ejemplo 4 — parcial 10p.1",
      text:
        "A, b -> E\n" +
        "A, λ -> B\n" +
        "B, a -> B\n" +
        "B, λ -> C\n" +
        "C, b -> D\n" +
        "C, λ -> E\n" +
        "D, b -> C\n" +
        "E, a -> E\n" +
        "I = {A}\n" +
        "F = {E}",
    },
  };

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("FAMain.initApp necesita un document.");
    }

    const textarea = doc.getElementById("fa-source");
    const exampleSelect = doc.getElementById("fa-example");
    const solveButton = doc.getElementById("fa-solve");
    const messagesEl = doc.getElementById("fa-messages");
    const resultsEl = doc.getElementById("fa-results");

    const blocks = {
      original: doc.getElementById("fa-original-diagram"),
      closures: doc.getElementById("fa-closures"),
      table1: doc.getElementById("fa-table1"),
      noteFinals: doc.getElementById("fa-note-finals"),
      table2: doc.getElementById("fa-table2"),
      table3: doc.getElementById("fa-table3"),
      detail: doc.getElementById("fa-detail"),
      noteNoLambda: doc.getElementById("fa-note-lambda"),
      nfa: doc.getElementById("fa-nfa-diagram"),
    };

    if (
      !textarea ||
      !exampleSelect ||
      !solveButton ||
      !messagesEl ||
      !resultsEl
    ) {
      throw new Error("Faltan elementos del DOM de la pantalla AEF-λ.");
    }

    Object.keys(blocks).forEach(function (key) {
      if (!blocks[key]) {
        throw new Error("Falta el contenedor " + key + " de la pantalla AEF-λ.");
      }
    });

    let lastResult = null;

    function removeChildren(node) {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
    }

    function clearMessages() {
      removeChildren(messagesEl);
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

    function hideResults() {
      resultsEl.hidden = true;
      Object.keys(blocks).forEach(function (key) {
        removeChildren(blocks[key]);
      });
    }

    function solve() {
      clearMessages();

      const parsed = FAParser.parse(textarea.value);

      parsed.warnings.forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });

      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        lastResult = null;
        hideResults();
        return null;
      }

      const result = FALambda.analyze(parsed.model);
      lastResult = result;

      if (!result.ok) {
        result.errors.forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        hideResults();
        return result;
      }

      addMessage("ok", "Autómata válido.");

      FARender.renderOriginalDiagram(blocks.original, result);
      FARender.renderClosures(blocks.closures, result);
      FARender.renderTable1(blocks.table1, result);
      FARender.renderNoteFinals(blocks.noteFinals, result);
      FARender.renderTable2(blocks.table2, result);
      FARender.renderTable3(blocks.table3, result);
      FARender.renderDetail(blocks.detail, result);
      FARender.renderNoteNoLambda(blocks.noteNoLambda, result);
      FARender.renderNfaDiagram(blocks.nfa, result);

      resultsEl.hidden = false;
      return result;
    }

    function loadExample(id) {
      const example = EXAMPLES[String(id)];
      if (!example) {
        return null;
      }
      textarea.value = example.text;
      exampleSelect.value = String(id);
      return solve();
    }

    solveButton.addEventListener("click", solve);
    exampleSelect.addEventListener("change", function () {
      loadExample(exampleSelect.value);
    });
    textarea.addEventListener("input", function () {
      lastResult = null;
    });

    loadExample("1");

    return {
      solve: solve,
      loadExample: loadExample,
      getLastResult: function () {
        return lastResult;
      },
      getSource: function () {
        return textarea.value;
      },
      setSource: function (text) {
        textarea.value = text;
        lastResult = null;
      },
      EXAMPLES: EXAMPLES,
    };
  }

  return {
    initApp: initApp,
    EXAMPLES: EXAMPLES,
  };
});

// Auto-arranque sólo en el navegador. En Node se llama a initApp con jsdom.
(function (root) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }
  if (!root.FAMain || !document.getElementById("fa-source")) {
    return;
  }

  function start() {
    root.FAMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
