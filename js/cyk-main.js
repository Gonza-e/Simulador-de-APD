/**
 * Integración de la pantalla CYK: conecta los inputs con el parser de
 * gramática, el algoritmo y el render. No contiene lógica del algoritmo.
 *
 * Se expone como módulo UMD: window.CYKMain en el navegador y
 * require() en Node (para el smoke test).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./cyk.js"),
      require("./cyk-grammar.js"),
      require("./cyk-render.js")
    );
  } else {
    root.CYKMain = factory(root.CYK, root.CYKGrammar, root.CYKRender);
  }
})(typeof self !== "undefined" ? self : this, function (CYK, CYKGrammar, CYKRender) {
  "use strict";

  const EXAMPLE_GRAMMAR = "Σ → S\nS → SS | XY | XZ\nY → SZ\nX → (\nZ → )";
  const EXAMPLE_INPUT = "(())()";

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("CYKMain.initApp necesita un document.");
    }

    const grammarEl = doc.getElementById("cyk-grammar");
    const inputEl = doc.getElementById("cyk-input");
    const solveBtn = doc.getElementById("cyk-solve");
    const exampleBtn = doc.getElementById("cyk-load-example");
    const messagesEl = doc.getElementById("cyk-messages");
    const verdictEl = doc.getElementById("cyk-verdict");
    const tableEl = doc.getElementById("cyk-table-container");
    const detailEl = doc.getElementById("cyk-cell-detail");

    if (
      !grammarEl ||
      !inputEl ||
      !solveBtn ||
      !exampleBtn ||
      !messagesEl ||
      !verdictEl ||
      !tableEl ||
      !detailEl
    ) {
      throw new Error("Faltan elementos del DOM para inicializar el simulador CYK.");
    }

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

    function showDetailPlaceholder() {
      removeChildren(detailEl);
      detailEl.className = "cyk-cell-detail";
      const placeholder = doc.createElement("p");
      placeholder.className = "cyk-placeholder";
      placeholder.textContent = "Hacé clic en una celda de la tabla para ver su justificación.";
      detailEl.appendChild(placeholder);
    }

    function resetResults() {
      lastResult = null;
      removeChildren(verdictEl);
      verdictEl.className = "cyk-verdict";
      removeChildren(tableEl);
      showDetailPlaceholder();
    }

    function solve() {
      clearMessages();
      resetResults();

      const parsed = CYKGrammar.parseGrammar(grammarEl.value);

      parsed.warnings.forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });

      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        return null;
      }

      addMessage("ok", "Gramática válida en FNC.");

      const result = CYK.run(parsed, inputEl.value);
      lastResult = result;

      CYKRender.renderTable(tableEl, result);
      CYKRender.renderVerdict(verdictEl, result);
      showDetailPlaceholder();

      return result;
    }

    function loadExample() {
      grammarEl.value = EXAMPLE_GRAMMAR;
      inputEl.value = EXAMPLE_INPUT;
      return solve();
    }

    function showCell(i, j) {
      if (!lastResult) {
        return;
      }
      CYKRender.markSelectedCell(tableEl, i, j);
      CYKRender.renderCellDetail(detailEl, lastResult, i, j);
    }

    function handleCellEvent(event) {
      const target = event.target;
      const cell =
        target && target.closest
          ? target.closest(".cyk-cell[data-i][data-j]")
          : null;
      if (!cell) {
        return;
      }
      const i = Number(cell.getAttribute("data-i"));
      const j = Number(cell.getAttribute("data-j"));
      if (i > 0 && j > 0) {
        showCell(i, j);
      }
    }

    tableEl.addEventListener("click", handleCellEvent);
    tableEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter" || event.key === " " || event.key === "Spacebar") {
        handleCellEvent(event);
        if (
          event.target &&
          event.target.classList &&
          event.target.classList.contains("cyk-cell")
        ) {
          event.preventDefault();
        }
      }
    });

    solveBtn.addEventListener("click", solve);
    exampleBtn.addEventListener("click", loadExample);
    inputEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        solve();
      }
    });

    // El ejemplo queda precargado y resuelto al abrir la página.
    loadExample();

    return {
      solve: solve,
      loadExample: loadExample,
      showCell: showCell,
      getLastResult: function () {
        return lastResult;
      },
      getGrammar: function () {
        return grammarEl.value;
      },
      setGrammar: function (text) {
        grammarEl.value = text;
      },
      getInput: function () {
        return inputEl.value;
      },
      setInput: function (text) {
        inputEl.value = text;
      },
    };
  }

  return {
    initApp: initApp,
    EXAMPLE_GRAMMAR: EXAMPLE_GRAMMAR,
    EXAMPLE_INPUT: EXAMPLE_INPUT,
  };
});

// Auto-arranque sólo en el navegador. En Node (tests) se llama a initApp
// explícitamente con el document de jsdom.
(function (root) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }
  if (!root.CYKMain || !document.getElementById("cyk-grammar")) {
    return;
  }

  function start() {
    root.CYKMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
