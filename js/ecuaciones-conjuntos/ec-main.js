/**
 * ec-main.js
 * -----------------------------------------------------------------------
 * Integración de la pantalla "Ecuaciones de conjuntos".
 *
 * Conecta las dos entradas (texto o editor gráfico de AEF), el parser
 * ec-parser.js, el núcleo ec-system.js y el render ec-render.js.
 * No contiene lógica de resolución.
 *
 * Se expone como módulo UMD: window.ECMain / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../automatas-finitos/fa-parser.js"),
      require("./ec-parser.js"),
      require("./ec-system.js"),
      require("../automatas-finitos/fa-graph-editor.js"),
      require("./ec-render.js")
    );
  } else {
    root.ECMain = factory(
      root.FAParser,
      root.ECParser,
      root.ECSystem,
      root.FAGraphEditor,
      root.ECRender
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  FAParser,
  ECParser,
  ECSystem,
  FAGraphEditor,
  ECRender
) {
  "use strict";

  const TEXT_EXAMPLES = {
    1: {
      title: "Ejemplo 1 — apunte Ej. 15 (3 estados)",
      text:
        "A = 1A ∪ 0B ∪ λ\n" +
        "B = 1B ∪ 1C\n" +
        "C = 1A ∪ 0B ∪ 1C\n" +
        "L = A",
    },
    2: {
      title: "Ejemplo 2 — apunte Ej. 10 y 11 (L = 1(00)*1)",
      text:
        "A = 1B\n" +
        "B = 0C ∪ 1D\n" +
        "C = 0B\n" +
        "D = λ\n" +
        "L = A",
    },
    3: {
      title: "Ejemplo 3 — apunte Ej. 12 (L = A ∪ B)",
      text:
        "A = 1A ∪ 1C\n" +
        "B = 0A ∪ 1B ∪ 1C ∪ λ\n" +
        "C = 1B ∪ 0C ∪ λ\n" +
        "L = A ∪ B",
    },
    4: {
      title: "Ejemplo 4 — reglas previas (trampa e inaccesible)",
      text:
        "A = 0B ∪ λ\n" +
        "B = 1A ∪ 0C\n" +
        "C = 0C ∪ 1C\n" +
        "D = 0A\n" +
        "L = A",
    },
    5: {
      title: "Ejemplo 5 — coeficientes regulares",
      text:
        "A = (1 ∪ 11*0)A ∪ 11*1B\n" +
        "B = 0A ∪ λ\n" +
        "L = A",
    },
  };

  const AEF_EXAMPLES = {
    1: {
      title: "Ejemplo 1 — apunte Ej. 15 (3 estados)",
      text:
        "A, 1 -> A\n" +
        "A, 0 -> B\n" +
        "B, 1 -> B, C\n" +
        "C, 1 -> A, C\n" +
        "C, 0 -> B\n" +
        "I = {A}\n" +
        "F = {A}",
    },
    2: {
      title: "Ejemplo 2 — apunte Ej. 10 (L = 1(00)*1)",
      text:
        "A, 1 -> B\n" +
        "B, 0 -> C\n" +
        "B, 1 -> D\n" +
        "C, 0 -> B\n" +
        "I = {A}\n" +
        "F = {D}",
    },
    3: {
      title: "Ejemplo 3 — apunte Ej. 12 (dos iniciales)",
      text:
        "A, 1 -> A, C\n" +
        "B, 0 -> A\n" +
        "B, 1 -> B, C\n" +
        "C, 1 -> B\n" +
        "C, 0 -> C\n" +
        "I = {A, B}\n" +
        "F = {B, C}",
    },
    4: {
      title: "Ejemplo 4 — reglas previas (trampa e inaccesible)",
      text:
        "A, 0 -> B\n" +
        "B, 1 -> A\n" +
        "B, 0 -> C\n" +
        "C, 0 -> C\n" +
        "C, 1 -> C\n" +
        "D, 0 -> A\n" +
        "I = {A}\n" +
        "F = {A}",
    },
  };

  // Modal genérico, mismo mecanismo que usa el editor del APD: nada de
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
      throw new Error("ECMain.initApp necesita un document.");
    }

    const cytoscapeLib = options && options.cytoscapeLib;
    if (!cytoscapeLib) {
      throw new Error("ECMain.initApp necesita cytoscape.");
    }

    if (
      options.edgehandlesLib &&
      typeof cytoscapeLib.use === "function" &&
      !cytoscapeLib.__ecEdgehandlesRegistered
    ) {
      try {
        cytoscapeLib.use(options.edgehandlesLib);
        cytoscapeLib.__ecEdgehandlesRegistered = true;
      } catch (err) {
        console.error("[EC] no se pudo registrar edgehandles:", err);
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
      tabText: byId("tab-text"),
      tabGraph: byId("tab-graph"),
      panelText: byId("panel-text"),
      panelGraph: byId("panel-graph"),
      text: byId("ec-text"),
      textExample: byId("ec-text-example"),
      loadTextExample: byId("btn-load-text-example"),
      aefExample: byId("ec-aef-example"),
      loadAefExample: byId("btn-load-aef-example"),
      addState: byId("btn-add-state"),
      connect: byId("btn-connect"),
      toggleInitial: byId("btn-toggle-initial"),
      toggleFinal: byId("btn-toggle-final"),
      remove: byId("btn-delete-selected"),
      resetCurve: byId("btn-reset-curve"),
      clear: byId("btn-clear"),
      orderSelect: byId("ec-order"),
      manualRow: byId("ec-manual-row"),
      manualOrder: byId("ec-manual-order"),
      solve: byId("btn-solve"),
      step: byId("btn-step"),
      stepControls: byId("step-controls"),
      stepPrev: byId("btn-step-prev"),
      stepNext: byId("btn-step-next"),
      stepAll: byId("btn-step-all"),
      stepStatus: byId("step-status"),
      messages: byId("ec-messages"),
      results: byId("ec-results"),
      system: byId("ec-system"),
      target: byId("ec-target"),
      rules: byId("ec-rules"),
      steps: byId("ec-steps"),
      result: byId("ec-result"),
      notes: byId("ec-notes"),
      diagramBlock: byId("ec-diagram-block"),
      diagram: byId("ec-diagram"),
    };

    const required = [
      "tabText",
      "tabGraph",
      "panelText",
      "panelGraph",
      "text",
      "textExample",
      "loadTextExample",
      "aefExample",
      "loadAefExample",
      "addState",
      "connect",
      "toggleInitial",
      "toggleFinal",
      "remove",
      "resetCurve",
      "clear",
      "orderSelect",
      "manualRow",
      "manualOrder",
      "solve",
      "step",
      "stepControls",
      "stepPrev",
      "stepNext",
      "stepAll",
      "stepStatus",
      "messages",
      "results",
      "system",
      "target",
      "rules",
      "steps",
      "result",
      "notes",
      "diagramBlock",
      "diagram",
    ];

    required.forEach(function (key) {
      if (!elements[key]) {
        throw new Error(
          "Falta el elemento " + key + " de la pantalla de ecuaciones."
        );
      }
    });

    const modal = createModalController(doc, byId("modal-root"));

    let activeTab = "text";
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

    function clearResultBlocks() {
      [
        elements.system,
        elements.target,
        elements.rules,
        elements.steps,
        elements.result,
        elements.notes,
        elements.diagram,
      ].forEach(function (block) {
        while (block.firstChild) {
          block.removeChild(block.firstChild);
        }
      });
    }

    function hideResults() {
      elements.results.hidden = true;
      elements.stepControls.hidden = true;
      elements.diagramBlock.hidden = true;
      lastResult = null;
      stepMode = false;
      visibleSteps = 0;
      clearResultBlocks();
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
                resolve(
                  FAGraphEditor.normalizeSymbols(values.symbols).join(",")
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

    function setActiveTab(tab) {
      activeTab = tab;
      const isText = tab === "text";

      elements.tabText.classList.toggle("ec-tab-active", isText);
      elements.tabGraph.classList.toggle("ec-tab-active", !isText);
      elements.tabText.setAttribute("aria-selected", String(isText));
      elements.tabGraph.setAttribute("aria-selected", String(!isText));
      elements.panelText.hidden = !isText;
      elements.panelGraph.hidden = isText;
      hideResults();
    }

    function updateManualRow() {
      elements.manualRow.hidden = elements.orderSelect.value !== "manual";
    }

    function renderCurrent() {
      if (!lastResult) {
        return;
      }
      elements.diagramBlock.hidden =
        lastResult.sourceSystem.source !== "automaton";
      ECRender.renderAll(
        {
          system: elements.system,
          target: elements.target,
          rules: elements.rules,
          steps: elements.steps,
          result: elements.result,
          notes: elements.notes,
          diagram: elements.diagram,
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

    function parseManualOrder() {
      return elements.manualOrder.value
        .split(/[\s,;]+/)
        .map(function (item) {
          return item.trim();
        })
        .filter(function (item) {
          return item !== "";
        });
    }

    function buildSystem() {
      if (activeTab === "text") {
        const parsed = ECParser.parseSystem(elements.text.value);
        if (!parsed.ok) {
          return {
            ok: false,
            errors: parsed.errors.map(function (error) {
              return "Línea " + error.line + ": " + error.message;
            }),
          };
        }
        return { ok: true, system: parsed.system };
      }

      const model = editor.exportModel();
      const built = ECSystem.fromAutomaton(model);
      if (!built.ok) {
        return { ok: false, errors: built.errors };
      }
      return { ok: true, system: built.system };
    }

    function solve() {
      setConnectMode(false);
      clearMessages();

      const built = buildSystem();
      if (!built.ok) {
        built.errors.forEach(function (error) {
          addMessage("error", error);
        });
        hideResults();
        return null;
      }

      const result = ECSystem.solve(built.system, {
        order: elements.orderSelect.value,
        manualOrder: parseManualOrder(),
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
        "Resolución lista: " +
          result.steps.length +
          " líneas. " +
          result.result.text
      );
      return result;
    }

    function enterStepMode() {
      if (!lastResult) {
        const result = solve();
        if (!result) {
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
        elements.connect.classList.add("ec-active");
        elements.connect.textContent = "+ Transición (activo)";
      } else {
        editor.disableConnectMode();
        elements.connect.classList.remove("ec-active");
        elements.connect.textContent = "+ Transición";
      }
    }

    function loadTextExample(id) {
      const example = TEXT_EXAMPLES[String(id)];
      if (!example) {
        return null;
      }
      elements.text.value = example.text;
      elements.textExample.value = String(id);
      setActiveTab("text");
      clearMessages();
      addMessage("ok", example.title + " cargado.");
      return example;
    }

    function loadAefExample(id) {
      const example = AEF_EXAMPLES[String(id)];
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
      elements.aefExample.value = String(id);
      setActiveTab("graph");
      addMessage("ok", example.title + " cargado.");
      return parsed.model;
    }

    elements.tabText.addEventListener("click", function () {
      setActiveTab("text");
    });
    elements.tabGraph.addEventListener("click", function () {
      setActiveTab("graph");
    });

    elements.orderSelect.addEventListener("change", updateManualRow);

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
      addMessage(
        "warning",
        "Seleccioná un estado o una transición para eliminarla."
      );
    });

    elements.resetCurve.addEventListener("click", function () {
      const edge = editor.getSelectedEdgeId();
      if (!edge) {
        addMessage(
          "warning",
          "Seleccioná una transición para restablecer su curva."
        );
        return;
      }
      editor.resetEdgeCurve(edge);
    });

    elements.clear.addEventListener("click", function () {
      editor.clear();
      clearMessages();
    });

    elements.loadTextExample.addEventListener("click", function () {
      loadTextExample(elements.textExample.value);
    });

    elements.loadAefExample.addEventListener("click", function () {
      loadAefExample(elements.aefExample.value);
    });

    editor.on("change", function () {
      hideResults();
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

    elements.solve.addEventListener("click", solve);
    elements.step.addEventListener("click", enterStepMode);
    elements.stepNext.addEventListener("click", stepNext);
    elements.stepPrev.addEventListener("click", stepPrev);
    elements.stepAll.addEventListener("click", showAllSteps);

    updateManualRow();
    loadTextExample("1");
    loadAefExample("1");
    setActiveTab("text");
    clearMessages();

    return {
      editor: editor,
      solve: solve,
      enterStepMode: enterStepMode,
      stepNext: stepNext,
      stepPrev: stepPrev,
      showAllSteps: showAllSteps,
      loadTextExample: loadTextExample,
      loadAefExample: loadAefExample,
      setActiveTab: setActiveTab,
      getLastResult: function () {
        return lastResult;
      },
      getVisibleSteps: function () {
        return visibleSteps;
      },
      TEXT_EXAMPLES: TEXT_EXAMPLES,
      AEF_EXAMPLES: AEF_EXAMPLES,
    };
  }

  return {
    initApp: initApp,
    TEXT_EXAMPLES: TEXT_EXAMPLES,
    AEF_EXAMPLES: AEF_EXAMPLES,
  };
});

// Auto-arranque sólo en el navegador. En Node se llama a initApp con jsdom.
(function (root) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }
  if (!root.ECMain || !document.getElementById("graph-canvas")) {
    return;
  }

  function start() {
    root.ECMain.initApp({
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
