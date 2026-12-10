/**
 * Integración de la pantalla "AEF-λ → AEFND".
 *
 * Conecta el editor gráfico (fa-graph-editor) con el parser (texto
 * opcional), el módulo fa-lambda y el render. No contiene lógica de
 * transformación.
 *
 * Se expone como módulo UMD: window.FAMain / require() en Node (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./fa-parser.js"),
      require("./fa-lambda.js"),
      require("./fa-render.js"),
      require("./fa-graph-editor.js")
    );
  } else {
    root.FAMain = factory(
      root.FAParser,
      root.FALambda,
      root.FARender,
      root.FAGraphEditor
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  FAParser,
  FALambda,
  FARender,
  FAGraphEditor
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

  // Modal genérico, igual mecanismo que usa el editor del AEFND: nada de
  // prompt()/alert() nativos para pedir ids o símbolos.
  function createModalController(document, rootElement) {
    function open(config) {
      rootElement.innerHTML = "";
      const overlay = document.createElement("div");
      overlay.className = "pda-modal-overlay";

      const box = document.createElement("div");
      box.className = "pda-modal";

      const title = document.createElement("h3");
      title.textContent = config.title;
      box.appendChild(title);

      if (config.message) {
        const message = document.createElement("p");
        message.className = "pda-modal-message";
        message.textContent = config.message;
        box.appendChild(message);
      }

      const inputs = {};
      (config.fields || []).forEach(function (field) {
        const label = document.createElement("label");
        label.className = "pda-modal-field";
        const span = document.createElement("span");
        span.textContent = field.label;
        label.appendChild(span);

        let input;
        if (field.type === "select") {
          input = document.createElement("select");
          (field.options || []).forEach(function (option) {
            const node = document.createElement("option");
            node.value = option.value;
            node.textContent = option.label;
            input.appendChild(node);
          });
        } else {
          input = document.createElement("input");
          input.type = "text";
          input.placeholder = field.placeholder || "";
        }
        input.value = field.value != null ? field.value : "";
        input.name = field.name;
        label.appendChild(input);
        box.appendChild(label);
        inputs[field.name] = input;
      });

      const errorLine = document.createElement("div");
      errorLine.className = "pda-modal-error";
      box.appendChild(errorLine);

      const actions = document.createElement("div");
      actions.className = "pda-modal-actions";
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.textContent = "Cancelar";
      cancelButton.className = "pda-btn pda-btn-ghost";
      const okButton = document.createElement("button");
      okButton.type = "button";
      okButton.textContent = config.submitLabel || "Aceptar";
      okButton.className = "pda-btn pda-btn-primary";
      actions.appendChild(cancelButton);
      actions.appendChild(okButton);
      box.appendChild(actions);

      overlay.appendChild(box);
      rootElement.appendChild(overlay);

      function close() {
        rootElement.innerHTML = "";
      }

      function submit() {
        const values = {};
        Object.keys(inputs).forEach(function (key) {
          values[key] = inputs[key].value;
        });
        try {
          if (config.onSubmit) {
            config.onSubmit(values);
          }
          close();
        } catch (err) {
          errorLine.textContent = err.message;
        }
      }

      cancelButton.addEventListener("click", function () {
        close();
        if (config.onCancel) {
          config.onCancel();
        }
      });
      okButton.addEventListener("click", submit);
      overlay.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          submit();
        }
        if (event.key === "Escape") {
          close();
          if (config.onCancel) {
            config.onCancel();
          }
        }
      });

      const firstInput = Object.values(inputs)[0];
      if (firstInput && firstInput.focus) {
        firstInput.focus();
      }

      return { close: close, submit: submit };
    }

    return { open: open };
  }

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("FAMain.initApp necesita un document.");
    }

    const cytoscapeLib = options && options.cytoscapeLib;
    if (!cytoscapeLib) {
      throw new Error("FAMain.initApp necesita cytoscape.");
    }

    if (
      options.edgehandlesLib &&
      typeof cytoscapeLib.use === "function" &&
      !cytoscapeLib.__faEdgehandlesRegistered
    ) {
      try {
        cytoscapeLib.use(options.edgehandlesLib);
        cytoscapeLib.__faEdgehandlesRegistered = true;
      } catch (err) {
        console.error("[AEF-λ] no se pudo registrar edgehandles:", err);
      }
    }

    const byId = function (id) {
      return doc.getElementById(id);
    };

    const elements = {
      graphCanvas:
        options && Object.prototype.hasOwnProperty.call(options, "graphContainer")
          ? options.graphContainer
          : byId("fa-graph-canvas"),
      exampleSelect: byId("fa-example"),
      loadExample: byId("fa-load-example"),
      addState: byId("fa-add-state"),
      connect: byId("fa-connect"),
      toggleInitial: byId("fa-toggle-initial"),
      toggleFinal: byId("fa-toggle-final"),
      remove: byId("fa-delete-selected"),
      resetCurve: byId("fa-reset-curve"),
      clear: byId("fa-clear"),
      solve: byId("fa-solve"),
      messages: byId("fa-messages"),
      results: byId("fa-results"),
      textPanel: byId("fa-text-panel"),
      text: byId("fa-text"),
      refreshText: byId("fa-refresh-text"),
      importText: byId("fa-import-text"),
      modalRoot: byId("modal-root"),
    };

    const required = [
      "exampleSelect",
      "loadExample",
      "addState",
      "connect",
      "toggleInitial",
      "toggleFinal",
      "remove",
      "resetCurve",
      "clear",
      "solve",
      "messages",
      "results",
      "textPanel",
      "text",
      "refreshText",
      "importText",
      "modalRoot",
    ];

    required.forEach(function (key) {
      if (!elements[key]) {
        throw new Error("Falta el elemento " + key + " de la pantalla AEF-λ.");
      }
    });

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

    Object.keys(blocks).forEach(function (key) {
      if (!blocks[key]) {
        throw new Error("Falta el contenedor " + key + " de la pantalla AEF-λ.");
      }
    });

    const modal = createModalController(doc, elements.modalRoot);

    let connectMode = false;
    let lastResult = null;

    function removeChildren(node) {
      while (node.firstChild) {
        node.removeChild(node.firstChild);
      }
    }

    function clearMessages() {
      removeChildren(elements.messages);
    }

    function addMessage(kind, text) {
      const message = doc.createElement("div");
      message.className = "pda-msg pda-msg-" + kind;
      message.textContent = text;
      elements.messages.appendChild(message);
    }

    function formatLine(line) {
      return line > 0 ? "Línea " + line + ": " : "";
    }

    function hideResults() {
      elements.results.hidden = true;
      lastResult = null;
      Object.keys(blocks).forEach(function (key) {
        removeChildren(blocks[key]);
      });
    }

    const editor = new FAGraphEditor(elements.graphCanvas, {
      cytoscape: cytoscapeLib,
      allowLambda: true,
      edgehandlesConfig: {
        promptSymbol: function (from, to) {
          return new Promise(function (resolve) {
            modal.open({
              title: "Transición " + from + " → " + to,
              message:
                "Dejá el campo vacío y presioná Enter para crear una transición λ.",
              fields: [
                {
                  name: "symbols",
                  label: "Símbolo(s)",
                  placeholder: "λ o 0,1",
                },
              ],
              submitLabel: "Agregar",
              onSubmit: function (values) {
                resolve(
                  FAGraphEditor.normalizeSymbols(values.symbols, {
                    allowLambda: true,
                  }).join(",")
                );
              },
              onCancel: function () {
                resolve(null);
              },
            });
          });
        },
        onError: function (message) {
          addMessage("error", message);
        },
      },
    });

    function refreshText() {
      elements.text.value = FAParser.format(editor.exportModel());
    }

    function solve(solveOptions) {
      if (!solveOptions || !solveOptions.keepMessages) {
        clearMessages();
      }

      const model = editor.exportModel();
      model.Sigma = FAParser.sortSymbols(model.Sigma);

      if (!model.Q || model.Q.length === 0) {
        addMessage(
          "error",
          "El autómata está vacío: agregá al menos un estado y una transición."
        );
        hideResults();
        return null;
      }

      if (model.I.length === 0) {
        addMessage(
          "warning",
          "No hay estado inicial: seleccioná un estado y usá «Inicial ⇄»."
        );
      }
      if (model.F.length === 0) {
        addMessage(
          "warning",
          "No hay estados finales: seleccioná un estado y usá «Final ⇄»."
        );
      }

      const result = FALambda.analyze(model);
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

      elements.results.hidden = false;
      return result;
    }

    function loadExample(id) {
      const example = EXAMPLES[String(id)];
      if (!example) {
        return null;
      }

      const parsed = FAParser.parse(example.text);
      clearMessages();
      parsed.warnings.forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });
      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        hideResults();
        return null;
      }

      editor.loadModel(parsed.model);
      elements.exampleSelect.value = String(id);
      refreshText();

      const result = solve({ keepMessages: true });
      if (result && result.ok) {
        addMessage("ok", example.title + " cargado.");
      }
      return result;
    }

    function importFromText() {
      const parsed = FAParser.parse(elements.text.value);
      clearMessages();
      parsed.warnings.forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });
      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", formatLine(error.line) + error.message);
        });
        hideResults();
        return null;
      }

      editor.loadModel(parsed.model);
      refreshText();

      const result = solve({ keepMessages: true });
      if (result && result.ok) {
        addMessage("ok", "Autómata importado desde el texto.");
      }
      return result;
    }

    function setConnectMode(enabled) {
      connectMode = !!enabled;
      if (connectMode) {
        editor.enableConnectMode();
        elements.connect.classList.add("fa-active");
        elements.connect.textContent = "+ Transición (activo)";
      } else {
        editor.disableConnectMode();
        elements.connect.classList.remove("fa-active");
        elements.connect.textContent = "+ Transición";
      }
    }

    editor.on("change", function () {
      hideResults();
      refreshText();
    });

    editor.on("edgeDoubleClick", function (payload) {
      modal.open({
        title: "Cambiar símbolos de la transición",
        message:
          "Dejá el campo vacío y presioná Enter para convertirla en una transición λ.",
        fields: [
          {
            name: "symbols",
            label: "Símbolo(s)",
            value: payload.currentSymbol,
            placeholder: "λ o 0,1",
          },
        ],
        submitLabel: "Guardar",
        onSubmit: function (values) {
          editor.setTransitionSymbols(payload.edgeId, values.symbols);
        },
      });
    });

    elements.addState.addEventListener("click", function () {
      modal.open({
        title: "Nuevo estado",
        fields: [
          {
            name: "id",
            label: "Identificador",
            value: editor.nextStateId(),
            placeholder: "p.ej. A",
          },
        ],
        submitLabel: "Agregar",
        onSubmit: function (values) {
          editor.addState(values.id.trim());
        },
      });
    });

    elements.connect.addEventListener("click", function () {
      setConnectMode(!connectMode);
    });

    elements.toggleInitial.addEventListener("click", function () {
      const state = editor.getSelectedStateId();
      if (!state) {
        addMessage("warning", "Seleccioná un estado para marcarlo como inicial.");
        return;
      }
      editor.toggleInitial(state);
    });

    elements.toggleFinal.addEventListener("click", function () {
      const state = editor.getSelectedStateId();
      if (!state) {
        addMessage("warning", "Seleccioná un estado para marcarlo como final.");
        return;
      }
      editor.toggleFinal(state);
    });

    elements.remove.addEventListener("click", function () {
      const edge = editor.getSelectedEdgeId();
      if (edge) {
        editor.removeTransition(edge);
        return;
      }
      const state = editor.getSelectedStateId();
      if (state) {
        editor.removeState(state);
        return;
      }
      addMessage("warning", "Seleccioná un estado o una transición para eliminarla.");
    });

    elements.resetCurve.addEventListener("click", function () {
      const edge = editor.getSelectedEdgeId();
      if (!edge) {
        addMessage("warning", "Seleccioná una transición para restablecer su curva.");
        return;
      }
      editor.resetEdgeCurve(edge);
    });

    elements.clear.addEventListener("click", function () {
      editor.clear();
      clearMessages();
    });

    elements.loadExample.addEventListener("click", function () {
      loadExample(elements.exampleSelect.value);
    });

    elements.exampleSelect.addEventListener("change", function () {
      loadExample(elements.exampleSelect.value);
    });

    elements.solve.addEventListener("click", function () {
      solve();
    });

    elements.refreshText.addEventListener("click", refreshText);
    elements.importText.addEventListener("click", importFromText);
    elements.textPanel.addEventListener("toggle", function () {
      if (elements.textPanel.open) {
        refreshText();
      }
    });

    loadExample("1");

    return {
      editor: editor,
      solve: solve,
      loadExample: loadExample,
      importFromText: importFromText,
      getLastResult: function () {
        return lastResult;
      },
      getSource: function () {
        return elements.text.value;
      },
      setSource: function (text) {
        elements.text.value = text;
        return importFromText();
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
  if (!root.FAMain || !document.getElementById("fa-graph-canvas")) {
    return;
  }

  function start() {
    root.FAMain.initApp({
      document: document,
      cytoscapeLib: root.cytoscape,
      edgehandlesLib: root.cytoscapeEdgehandles,
      graphContainer: document.getElementById("fa-graph-canvas"),
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
