/**
 * Integración de la pantalla "Transformaciones de GLC".
 *
 * Conecta las tres pestañas con el parser, los módulos de lógica y el
 * render. No contiene lógica de transformación.
 *
 * Se expone como módulo UMD: window.CFGMain / require() en Node (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./cfg-grammar.js"),
      require("./cfg-useless.js"),
      require("./cfg-lambda.js"),
      require("./cfg-nongen.js"),
      require("./cfg-render.js")
    );
  } else {
    root.CFGMain = factory(
      root.CFG,
      root.CFGUseless,
      root.CFGLambda,
      root.CFGNongen,
      root.CFGRender
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  CFG,
  CFGUseless,
  CFGLambda,
  CFGNongen,
  CFGRender
) {
  "use strict";

  const EXAMPLES = {
    useless: "Σ → S\nS → AB\nS → aS\nS → a\nB → Sb\nC → aC",
    lambda: "Σ → ABb | ABC\nA → aA | λ\nB → bB | λ\nC → abC | AB",
    nongen: "Σ → A | B\nA → B | C | aB | b\nB → C\nC → Aa | B",
  };

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("CFGMain.initApp necesita un document.");
    }

    const tabButtons = Array.prototype.slice.call(
      doc.querySelectorAll("[data-tab]")
    );
    const panels = Array.prototype.slice.call(
      doc.querySelectorAll("[data-panel]")
    );

    if (tabButtons.length === 0) {
      throw new Error("No se encontraron las pestañas de la pantalla GLC.");
    }

    const steps = {};
    let activeTab = "useless";

    function activate(name, focus) {
      activeTab = name;

      tabButtons.forEach(function (button) {
        const selected = button.getAttribute("data-tab") === name;
        button.setAttribute("aria-selected", selected ? "true" : "false");
        button.setAttribute("tabindex", selected ? "0" : "-1");
        button.classList.toggle("glc-tab-active", selected);
        if (selected && focus) {
          button.focus();
        }
      });

      panels.forEach(function (panel) {
        const selected = panel.getAttribute("data-panel") === name;
        panel.hidden = !selected;
        panel.classList.toggle("glc-panel-active", selected);
      });
    }

    tabButtons.forEach(function (button, index) {
      button.addEventListener("click", function () {
        activate(button.getAttribute("data-tab"));
      });

      button.addEventListener("keydown", function (event) {
        let nextIndex = null;

        if (event.key === "ArrowRight") {
          nextIndex = (index + 1) % tabButtons.length;
        } else if (event.key === "ArrowLeft") {
          nextIndex = (index - 1 + tabButtons.length) % tabButtons.length;
        } else if (event.key === "Home") {
          nextIndex = 0;
        } else if (event.key === "End") {
          nextIndex = tabButtons.length - 1;
        }

        if (nextIndex !== null) {
          event.preventDefault();
          activate(tabButtons[nextIndex].getAttribute("data-tab"), true);
        }
      });
    });

    function formatLine(line) {
      return line > 0 ? "Línea " + line + ": " : "";
    }

    function removeChildren(node) {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
    }

    function createStep(config) {
      const textarea = doc.getElementById(config.prefix + "-grammar");
      const loadButton = doc.getElementById(config.prefix + "-load");
      const solveButton = doc.getElementById(config.prefix + "-solve");
      const nextButton = doc.getElementById(config.prefix + "-next");
      const messagesEl = doc.getElementById(config.prefix + "-messages");
      const resultsEl = doc.getElementById(config.prefix + "-results");

      if (
        !textarea ||
        !loadButton ||
        !solveButton ||
        !messagesEl ||
        !resultsEl
      ) {
        throw new Error(
          "Faltan elementos del DOM para el paso " + config.prefix + "."
        );
      }

      const blocks = {};
      Object.keys(config.blocks).forEach(function (key) {
        const node = doc.getElementById(config.blocks[key]);
        if (!node) {
          throw new Error("Falta el contenedor " + config.blocks[key] + ".");
        }
        blocks[key] = node;
      });

      let lastResult = null;
      let pendingGrammar = null;

      function clearMessages() {
        removeChildren(messagesEl);
      }

      function addMessage(kind, text) {
        const message = doc.createElement("div");
        message.className = "pda-msg pda-msg-" + kind;
        message.textContent = text;
        messagesEl.appendChild(message);
      }

      function clearResults() {
        Object.keys(blocks).forEach(function (key) {
          removeChildren(blocks[key]);
        });
      }

      function hideResults() {
        resultsEl.hidden = true;
        clearResults();
      }

      function updateNext() {
        if (nextButton) {
          nextButton.disabled = !(lastResult && lastResult.ok);
        }
      }

      function solve() {
        clearMessages();

        let grammar;

        if (pendingGrammar) {
          grammar = pendingGrammar;
          addMessage("ok", "Gramática cargada desde el paso anterior.");
        } else {
          const parsed = CFG.parse(textarea.value);

          parsed.warnings.forEach(function (warning) {
            addMessage("warning", formatLine(warning.line) + warning.message);
          });

          if (!parsed.ok) {
            parsed.errors.forEach(function (error) {
              addMessage("error", formatLine(error.line) + error.message);
            });
            lastResult = null;
            hideResults();
            updateNext();
            return null;
          }

          grammar = parsed;
          addMessage("ok", "Gramática válida.");
        }

        const result = config.analyze(grammar);
        lastResult = result;

        if (result.errors && result.errors.length > 0) {
          result.errors.forEach(function (error) {
            addMessage("error", formatLine(error.line) + error.message);
          });
          hideResults();
          updateNext();
          return result;
        }

        if (config.extraMessages) {
          config.extraMessages(result).forEach(function (message) {
            addMessage(message.kind, message.text);
          });
        }

        config.render(result, blocks);
        resultsEl.hidden = false;
        updateNext();

        return result;
      }

      function loadExample() {
        textarea.value = config.example;
        pendingGrammar = null;
        return solve();
      }

      function receive(grammar, text) {
        pendingGrammar = grammar;
        textarea.value = text;
        activate(config.prefix);
        return solve();
      }

      loadButton.addEventListener("click", loadExample);
      solveButton.addEventListener("click", solve);

      textarea.addEventListener("input", function () {
        pendingGrammar = null;
        if (nextButton) {
          nextButton.disabled = true;
        }
      });

      if (nextButton && config.next) {
        nextButton.addEventListener("click", function () {
          if (!lastResult || !lastResult.ok) {
            return;
          }
          const target = steps[config.next];
          if (target) {
            target.receive(lastResult.result, lastResult.resultText);
          }
        });
      }

      const api = {
        name: config.prefix,
        solve: solve,
        loadExample: loadExample,
        receive: receive,
        getLastResult: function () {
          return lastResult;
        },
        getGrammar: function () {
          return textarea.value;
        },
        setGrammar: function (text) {
          textarea.value = text;
          pendingGrammar = null;
        },
        setInputGrammar: function (grammar) {
          pendingGrammar = grammar;
        },
      };

      steps[config.prefix] = api;
      return api;
    }

    createStep({
      prefix: "useless",
      example: EXAMPLES.useless,
      analyze: CFGUseless.analyze,
      blocks: {
        table: "useless-table",
        tTrace: "useless-t-trace",
        sTrace: "useless-s-trace",
        final: "useless-final",
      },
      render: function (result, blocks) {
        CFGRender.renderUselessTable(blocks.table, result);
        CFGRender.renderUselessMarkT(blocks.tTrace, result);
        CFGRender.renderUselessMarkSigma(blocks.sTrace, result);
        CFGRender.renderUselessFinal(blocks.final, result);
      },
      extraMessages: function (result) {
        if (result.emptyLanguage) {
          return [
            {
              kind: "warning",
              text: "Σ ∉ N_T: el lenguaje generado es vacío (L(G) = ∅).",
            },
          ];
        }
        return [];
      },
    });

    createStep({
      prefix: "lambda",
      example: EXAMPLES.lambda,
      analyze: CFGLambda.analyze,
      blocks: {
        anul: "lambda-anul",
        table: "lambda-table",
        final: "lambda-final",
      },
      render: function (result, blocks) {
        CFGRender.renderLambdaAnul(blocks.anul, result);
        CFGRender.renderLambdaTable(blocks.table, result);
        CFGRender.renderLambdaFinal(blocks.final, result);
      },
      extraMessages: function (result) {
        if (result.warning) {
          return [{ kind: "warning", text: result.warning }];
        }
        return [];
      },
      next: "nongen",
    });

    createStep({
      prefix: "nongen",
      example: EXAMPLES.nongen,
      analyze: CFGNongen.analyze,
      blocks: {
        automaton: "nongen-automaton",
        sets: "nongen-sets",
        paths: "nongen-paths",
        rule1: "nongen-rule1",
        rule2: "nongen-rule2",
        final: "nongen-final",
      },
      render: function (result, blocks) {
        CFGRender.renderNongenAutomaton(blocks.automaton, result);
        CFGRender.renderNongenSets(blocks.sets, result);
        CFGRender.renderNongenPaths(blocks.paths, result);
        CFGRender.renderNongenRule1(blocks.rule1, result);
        CFGRender.renderNongenRule2(blocks.rule2, result);
        CFGRender.renderNongenFinal(blocks.final, result);
      },
      extraMessages: function (result) {
        return (result.warnings || []).map(function (warning) {
          return {
            kind: "warning",
            text: formatLine(warning.line) + warning.message,
          };
        });
      },
      next: "useless",
    });

    // Ejemplos precargados; se resuelve sólo la pestaña visible.
    doc.getElementById("useless-grammar").value = EXAMPLES.useless;
    doc.getElementById("lambda-grammar").value = EXAMPLES.lambda;
    doc.getElementById("nongen-grammar").value = EXAMPLES.nongen;

    activate("useless");
    steps.useless.solve();

    return {
      activate: activate,
      steps: steps,
      getActiveTab: function () {
        return activeTab;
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
  if (!root.CFGMain || !document.getElementById("useless-grammar")) {
    return;
  }

  function start() {
    root.CFGMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
