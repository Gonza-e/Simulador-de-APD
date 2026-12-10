/**
 * aefd-main.js
 * -----------------------------------------------------------------------
 * Integración de la pantalla "AEFND → AEFD".
 *
 * Conecta el editor gráfico con fa-parser (texto opcional), fa-subset
 * (construcción por conjuntos) y aefd-render. No contiene lógica de
 * transformación.
 *
 * Se expone como módulo UMD: window.AEFDMain / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../automatas-finitos/fa-parser.js"),
      require("./fa-subset.js"),
      require("../automatas-finitos/fa-graph-editor.js"),
      require("./aefd-render.js")
    );
  } else {
    root.AEFDMain = factory(
      root.FAParser,
      root.FASubset,
      root.FAGraphEditor,
      root.AEFDRender
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  FAParser,
  FASubset,
  FAGraphEditor,
  AEFDRender
) {
  "use strict";

  const EXAMPLES = {
    1: {
      title: "Ejemplo 1 — resolución manual (con estado trampa)",
      text:
        "A, 0 -> A, B\n" +
        "A, 1 -> B\n" +
        "B, 1 -> A, B\n" +
        "I = {A}\n" +
        "F = {B}",
    },
    2: {
      title: "Ejemplo 2 — subcadena 0110 (apunte, Ej. 3)",
      text:
        "A, 0 -> A, B\n" +
        "A, 1 -> A\n" +
        "B, 1 -> C\n" +
        "C, 1 -> D\n" +
        "D, 0 -> E\n" +
        "E, 0 -> E\n" +
        "E, 1 -> E\n" +
        "I = {A}\n" +
        "F = {E}",
    },
    3: {
      title: "Ejemplo 3 — varios iniciales y estado vacío",
      text:
        "A, a -> B\n" +
        "B, b -> A\n" +
        "I = {A, B}\n" +
        "F = {B}",
    },
    4: {
      title: "Ejemplo 4 — AEFND determinístico pero incompleto",
      text:
        "A, 0 -> B\n" +
        "B, 1 -> A\n" +
        "I = {A}\n" +
        "F = {B}",
    },
  };

  // Modal genérico, igual mecanismo que usa el editor del APD: nada de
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
      throw new Error("AEFDMain.initApp necesita un document.");
    }

    const cytoscapeLib = options && options.cytoscapeLib;
    if (!cytoscapeLib) {
      throw new Error("AEFDMain.initApp necesita cytoscape.");
    }

    if (
      options.edgehandlesLib &&
      typeof cytoscapeLib.use === "function" &&
      !cytoscapeLib.__aefdEdgehandlesRegistered
    ) {
      try {
        cytoscapeLib.use(options.edgehandlesLib);
        cytoscapeLib.__aefdEdgehandlesRegistered = true;
      } catch (err) {
        console.error("[AEFD] no se pudo registrar edgehandles:", err);
      }
    }

    const byId = function (id) {
      return doc.getElementById(id);
    };

    const elements = {
      graphCanvas:
        options && Object.prototype.hasOwnProperty.call(options, "graphContainer")
          ? options.graphContainer
          : byId("graph-canvas"),
      exampleSelect: byId("example-select"),
      loadExample: byId("btn-load-example"),
      addState: byId("btn-add-state"),
      connect: byId("btn-connect"),
      toggleInitial: byId("btn-toggle-initial"),
      toggleFinal: byId("btn-toggle-final"),
      remove: byId("btn-delete-selected"),
      resetCurve: byId("btn-reset-curve"),
      clear: byId("btn-clear"),
      convert: byId("btn-convert"),
      step: byId("btn-step"),
      stepControls: byId("step-controls"),
      stepPrev: byId("btn-step-prev"),
      stepNext: byId("btn-step-next"),
      stepAll: byId("btn-step-all"),
      stepStatus: byId("step-status"),
      messages: byId("aefd-messages"),
      results: byId("aefd-results"),
      tree: byId("aefd-tree"),
      table: byId("aefd-table"),
      diagram: byId("aefd-diagram"),
      notes: byId("aefd-notes"),
      textPanel: byId("text-panel"),
      text: byId("aefd-text"),
      refreshText: byId("btn-refresh-text"),
      importText: byId("btn-import-text"),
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
      "convert",
      "step",
      "stepControls",
      "stepPrev",
      "stepNext",
      "stepAll",
      "stepStatus",
      "messages",
      "results",
      "tree",
      "table",
      "diagram",
      "notes",
      "textPanel",
      "text",
      "refreshText",
      "importText",
    ];

    required.forEach(function (key) {
      if (!elements[key]) {
        throw new Error("Falta el elemento " + key + " de la pantalla AEFND → AEFD.");
      }
    });

    const modal = createModalController(doc, byId("modal-root"));

    let connectMode = false;
    let lastResult = null;
    let stepMode = false;
    let visibleSteps = 0;

    function clearMessages() {
      while (elements.messages.firstChild) {
        elements.messages.removeChild(elements.messages.firstChild);
      }
    }

    function addMessage(kind, text) {
      const message = doc.createElement("div");
      message.className = "pda-msg pda-msg-" + kind;
      message.textContent = text;
      elements.messages.appendChild(message);
    }

    function hideResults() {
      elements.results.hidden = true;
      elements.stepControls.hidden = true;
      lastResult = null;
      stepMode = false;
      visibleSteps = 0;
      [elements.tree, elements.table, elements.diagram, elements.notes].forEach(
        function (block) {
          while (block.firstChild) {
            block.removeChild(block.firstChild);
          }
        }
      );
    }

    const editor = new FAGraphEditor(elements.graphCanvas, {
      cytoscape: cytoscapeLib,
      edgehandlesConfig: {
        promptSymbol: function (from, to) {
          return new Promise(function (resolve) {
            modal.open({
              title: "Transición " + from + " → " + to,
              fields: [
                {
                  name: "symbols",
                  label: "Símbolo(s)",
                  placeholder: "p.ej. 0 o 0,1",
                },
              ],
              submitLabel: "Agregar",
              onSubmit: function (values) {
                resolve(FAGraphEditor.normalizeSymbols(values.symbols).join(","));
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

    function renderCurrent() {
      if (!lastResult) {
        return;
      }
      AEFDRender.renderAll(
        {
          tree: elements.tree,
          table: elements.table,
          diagram: elements.diagram,
          notes: elements.notes,
        },
        lastResult,
        { visibleSteps: visibleSteps }
      );
    }

    function updateStepControls(show) {
      elements.stepControls.hidden = !show;
      if (!show || !lastResult) {
        return;
      }
      const total = lastResult.steps.length;
      elements.stepStatus.textContent =
        "Paso " + visibleSteps + " de " + total;
      elements.stepPrev.disabled = visibleSteps <= 0;
      elements.stepNext.disabled = visibleSteps >= total;
      elements.stepAll.disabled = visibleSteps >= total;
    }

    function convert() {
      setConnectMode(false);
      clearMessages();

      const result = FASubset.subsetConstruction(editor.exportModel());
      result.warnings.forEach(function (warning) {
        addMessage("warning", warning);
      });

      if (!result.ok) {
        result.errors.forEach(function (error) {
          addMessage("error", error);
        });
        hideResults();
        return null;
      }

      lastResult = result;
      stepMode = false;
      visibleSteps = result.steps.length;
      elements.results.hidden = false;
      renderCurrent();
      updateStepControls(false);
      addMessage(
        "ok",
        "Conversión lista: " +
          result.sets.length +
          " estados y " +
          result.steps.length +
          " pasos."
      );
      return result;
    }

    function enterStepMode() {
      if (!lastResult) {
        const result = convert();
        if (!result || !result.ok) {
          return;
        }
      }
      stepMode = true;
      visibleSteps = 0;
      elements.results.hidden = false;
      renderCurrent();
      updateStepControls(true);
    }

    function stepNext() {
      if (!stepMode || !lastResult) {
        enterStepMode();
        return;
      }
      visibleSteps = Math.min(lastResult.steps.length, visibleSteps + 1);
      renderCurrent();
      updateStepControls(true);
    }

    function stepPrev() {
      if (!stepMode || !lastResult) {
        return;
      }
      visibleSteps = Math.max(0, visibleSteps - 1);
      renderCurrent();
      updateStepControls(true);
    }

    function showAllSteps() {
      if (!lastResult) {
        return;
      }
      stepMode = true;
      visibleSteps = lastResult.steps.length;
      elements.results.hidden = false;
      renderCurrent();
      updateStepControls(true);
    }

    function setConnectMode(enabled) {
      connectMode = !!enabled;
      if (connectMode) {
        editor.enableConnectMode();
        elements.connect.classList.add("aefd-active");
        elements.connect.textContent = "+ Transición (activo)";
      } else {
        editor.disableConnectMode();
        elements.connect.classList.remove("aefd-active");
        elements.connect.textContent = "+ Transición";
      }
    }

    function loadExample(id) {
      const example = EXAMPLES[String(id)];
      if (!example) {
        return null;
      }

      const parsed = FAParser.parse(example.text);
      clearMessages();
      parsed.warnings.forEach(function (warning) {
        addMessage("warning", warning.message);
      });
      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", error.message);
        });
        return null;
      }

      editor.loadModel(parsed.model);
      elements.exampleSelect.value = String(id);
      refreshText();
      addMessage("ok", example.title + " cargado.");
      return parsed.model;
    }

    function importFromText() {
      const parsed = FAParser.parse(elements.text.value);
      clearMessages();
      parsed.warnings.forEach(function (warning) {
        addMessage("warning", warning.message);
      });
      if (!parsed.ok) {
        parsed.errors.forEach(function (error) {
          addMessage("error", error.message);
        });
        return null;
      }
      editor.loadModel(parsed.model);
      refreshText();
      addMessage("ok", "Autómata importado desde el texto.");
      return parsed.model;
    }

    editor.on("change", function () {
      hideResults();
      refreshText();
    });

    editor.on("edgeDoubleClick", function (payload) {
      modal.open({
        title: "Cambiar símbolos de la transición",
        fields: [
          {
            name: "symbols",
            label: "Símbolo(s)",
            value: payload.currentSymbol,
            placeholder: "p.ej. 0,1",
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

    elements.convert.addEventListener("click", convert);
    elements.step.addEventListener("click", enterStepMode);
    elements.stepNext.addEventListener("click", stepNext);
    elements.stepPrev.addEventListener("click", stepPrev);
    elements.stepAll.addEventListener("click", showAllSteps);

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
      convert: convert,
      enterStepMode: enterStepMode,
      stepNext: stepNext,
      stepPrev: stepPrev,
      showAllSteps: showAllSteps,
      loadExample: loadExample,
      importFromText: importFromText,
      getLastResult: function () {
        return lastResult;
      },
      getVisibleSteps: function () {
        return visibleSteps;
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
  if (!root.AEFDMain || !document.getElementById("graph-canvas")) {
    return;
  }

  function start() {
    root.AEFDMain.initApp({
      document: document,
      cytoscapeLib: root.cytoscape,
      edgehandlesLib: root.cytoscapeEdgehandles,
      graphContainer: document.getElementById("graph-canvas"),
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
