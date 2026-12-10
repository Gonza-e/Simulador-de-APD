/**
 * fsm-main.js
 * -----------------------------------------------------------------------
 * Integración de la pantalla "Reducción de máquinas de estados finitos".
 *
 * Conecta el editor gráfico (fsm-graph-editor), el algoritmo puro
 * (fsm-reduce) y el render (fsm-render). No contiene lógica de reducción.
 *
 * Se expone como módulo UMD: window.FSMMain / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./fsm-model.js"),
      require("./fsm-reduce.js"),
      require("./fsm-render.js"),
      require("./fsm-graph-editor.js")
    );
  } else {
    root.FSMMain = factory(
      root.FSMModel,
      root.FSMReduce,
      root.FSMRender,
      root.FSMGraphEditor
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  FSMModel,
  FSMReduce,
  FSMRender,
  FSMGraphEditor
) {
  "use strict";

  const TIPO_LABEL = {
    aceptor: "Aceptor",
    moore: "Estados (Moore)",
    mealy: "Transición (Mealy)",
  };

  function fsm(tipo, ids, specs, inicial, finales, salidas) {
    const model = FSMModel.createModel(tipo);
    model.inicial = inicial;
    model.finales = (finales || []).slice();

    ids.forEach(function (id) {
      const salida =
        tipo === "moore" && salidas && salidas[id] != null
          ? salidas[id]
          : undefined;
      FSMModel.addState(model, id, salida);
    });

    specs.forEach(function (spec) {
      const transition = {
        de: spec[0],
        entrada: spec[1],
        a: spec[2],
      };
      if (tipo === "mealy") {
        transition.salida = spec[3];
      }
      FSMModel.addTransition(model, transition);
    });

    return model;
  }

  const EXAMPLES = {
    aceptor: [
      {
        key: "5",
        title: "Ejemplo 5 — subcadena 0110 (8 → 5)",
        model: fsm(
          "aceptor",
          ["A", "B", "C", "D", "E", "F", "G", "H"],
          [
            ["A", "0", "B"],
            ["A", "1", "A"],
            ["B", "0", "B"],
            ["B", "1", "C"],
            ["C", "0", "B"],
            ["C", "1", "D"],
            ["D", "0", "E"],
            ["D", "1", "A"],
            ["E", "0", "E"],
            ["E", "1", "F"],
            ["F", "0", "E"],
            ["F", "1", "G"],
            ["G", "0", "E"],
            ["G", "1", "H"],
            ["H", "0", "E"],
            ["H", "1", "H"],
          ],
          "A",
          ["E", "F", "G", "H"]
        ),
      },
      {
        key: "6",
        title: "Ejemplo 6 — aceptor incompleto (se completa con ∅)",
        model: fsm(
          "aceptor",
          ["A", "B"],
          [
            ["A", "0", "B"],
            ["B", "1", "A"],
          ],
          "A",
          ["B"]
        ),
      },
      {
        key: "7",
        title: "Ejemplo 7 — aceptor no determinístico (error)",
        model: fsm(
          "aceptor",
          ["A", "B"],
          [
            ["A", "0", "A"],
            ["A", "0", "B"],
          ],
          "A",
          ["B"]
        ),
      },
    ],
    moore: [
      {
        key: "3",
        title: "Ejemplo 3 — Moore reducible (3 → 2)",
        model: fsm(
          "moore",
          ["A", "B", "C"],
          [
            ["A", "0", "B"],
            ["A", "1", "C"],
            ["B", "0", "A"],
            ["B", "1", "B"],
            ["C", "0", "A"],
            ["C", "1", "C"],
          ],
          "A",
          [],
          { A: "0", B: "1", C: "1" }
        ),
      },
      {
        key: "4",
        title: "Ejemplo 4 — Moore ya reducida (contador módulo 4)",
        model: fsm(
          "moore",
          ["A", "B", "C", "D"],
          [
            ["A", "0", "D"],
            ["A", "1", "B"],
            ["B", "0", "A"],
            ["B", "1", "C"],
            ["C", "0", "B"],
            ["C", "1", "D"],
            ["D", "0", "C"],
            ["D", "1", "A"],
          ],
          "A",
          [],
          { A: "0", B: "1", C: "2", D: "3" }
        ),
      },
    ],
    mealy: [
      {
        key: "1",
        title: "Ejemplo 1 — Mealy de la resolución manual (6 → 5)",
        model: fsm(
          "mealy",
          ["A", "B", "C", "D", "E", "F"],
          [
            ["A", "0", "B", "1"],
            ["A", "1", "F", "0"],
            ["B", "0", "C", "1"],
            ["B", "1", "E", "0"],
            ["C", "0", "C", "0"],
            ["C", "1", "D", "1"],
            ["D", "0", "C", "0"],
            ["D", "1", "D", "1"],
            ["E", "0", "C", "1"],
            ["E", "1", "D", "0"],
            ["F", "0", "B", "1"],
            ["F", "1", "E", "0"],
          ],
          "A",
          []
        ),
      },
      {
        key: "2",
        title: "Ejemplo 2 — Mealy del apunte, Ej. 14 (9 → 5)",
        model: fsm(
          "mealy",
          ["A", "B", "C", "D", "E", "F", "G", "H", "J"],
          [
            ["A", "0", "B", "0"],
            ["A", "1", "C", "0"],
            ["B", "0", "C", "1"],
            ["B", "1", "D", "1"],
            ["C", "0", "B", "0"],
            ["C", "1", "E", "0"],
            ["D", "0", "C", "1"],
            ["D", "1", "B", "1"],
            ["E", "0", "F", "1"],
            ["E", "1", "E", "1"],
            ["F", "0", "G", "0"],
            ["F", "1", "C", "0"],
            ["G", "0", "F", "1"],
            ["G", "1", "G", "1"],
            ["H", "0", "J", "1"],
            ["H", "1", "B", "0"],
            ["J", "0", "H", "1"],
            ["J", "1", "D", "0"],
          ],
          "A",
          []
        ),
      },
    ],
  };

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

        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = field.placeholder || "";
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
      throw new Error("FSMMain.initApp necesita un document.");
    }

    const cytoscapeLib = options && options.cytoscapeLib;
    if (!cytoscapeLib) {
      throw new Error("FSMMain.initApp necesita cytoscape.");
    }

    if (
      options.edgehandlesLib &&
      typeof cytoscapeLib.use === "function" &&
      !cytoscapeLib.__fsmEdgehandlesRegistered
    ) {
      try {
        cytoscapeLib.use(options.edgehandlesLib);
        cytoscapeLib.__fsmEdgehandlesRegistered = true;
      } catch (err) {
        console.error("[Reducción] no se pudo registrar edgehandles:", err);
      }
    }

    const byId = function (id) {
      return doc.getElementById(id);
    };

    const elements = {
      graphCanvas:
        options && Object.prototype.hasOwnProperty.call(options, "graphContainer")
          ? options.graphContainer
          : byId("red-graph-canvas"),
      typeButtons: Array.prototype.slice.call(
        doc.querySelectorAll(".red-type-btn")
      ),
      typeConfirm: byId("red-type-confirm"),
      addState: byId("red-add-state"),
      addTransition: byId("red-add-transition"),
      toggleInitial: byId("red-toggle-initial"),
      toggleFinal: byId("red-toggle-final"),
      remove: byId("red-delete-selected"),
      resetCurve: byId("red-reset-curve"),
      clear: byId("red-clear"),
      exampleSelect: byId("red-example"),
      loadExample: byId("red-load-example"),
      messages: byId("red-messages"),
      reduce: byId("red-reduce"),
      step: byId("red-step"),
      stepControls: byId("red-step-controls"),
      stepPrev: byId("red-step-prev"),
      stepNext: byId("red-step-next"),
      stepAll: byId("red-step-all"),
      stepStatus: byId("red-step-status"),
      results: byId("red-results"),
      modalRoot: byId("modal-root"),
    };

    const required = [
      "addState",
      "addTransition",
      "toggleInitial",
      "toggleFinal",
      "remove",
      "resetCurve",
      "clear",
      "exampleSelect",
      "loadExample",
      "messages",
      "reduce",
      "step",
      "stepControls",
      "stepPrev",
      "stepNext",
      "stepAll",
      "stepStatus",
      "results",
      "modalRoot",
    ];

    required.forEach(function (key) {
      if (!elements[key]) {
        throw new Error("Falta el elemento " + key + " de la pantalla de reducción.");
      }
    });

    if (!elements.typeConfirm || elements.typeButtons.length === 0) {
      throw new Error(
        "Faltan los botones de tipo de máquina de la pantalla de reducción."
      );
    }

    const modal = createModalController(doc, elements.modalRoot);

    let tipo = "aceptor";
    let connectMode = false;
    let lastResult = null;
    let lastRender = null;
    let visibleSteps = 0;
    let stepMode = false;
    let reducedEditor = null;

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

    function hideTypeConfirm() {
      removeChildren(elements.typeConfirm);
      elements.typeConfirm.hidden = true;
    }

    function hideResults() {
      if (reducedEditor) {
        reducedEditor.destroy();
        reducedEditor = null;
      }
      elements.results.hidden = true;
      removeChildren(elements.results);
      elements.stepControls.hidden = true;
      lastResult = null;
      lastRender = null;
      visibleSteps = 0;
    }

    function promptTransition(from, to) {
      return new Promise(function (resolve) {
        if (tipo === "mealy") {
          modal.open({
            title: "Transición " + from + " → " + to,
            message:
              "Cada transición Mealy lleva una entrada y una salida de un carácter.",
            fields: [
              { name: "entrada", label: "Entrada", placeholder: "0" },
              { name: "salida", label: "Salida", placeholder: "1" },
            ],
            submitLabel: "Agregar",
            onSubmit: function (values) {
              resolve({ entrada: values.entrada, salida: values.salida });
            },
            onCancel: function () {
              resolve(null);
            },
          });
          return;
        }

        modal.open({
          title: "Transición " + from + " → " + to,
          message:
            "Símbolos de entrada separados por coma (un solo carácter cada uno).",
          fields: [
            {
              name: "symbols",
              label: "Símbolo(s)",
              placeholder: "0,1",
            },
          ],
          submitLabel: "Agregar",
          onSubmit: function (values) {
            resolve({ symbols: values.symbols });
          },
          onCancel: function () {
            resolve(null);
          },
        });
      });
    }

    const editor = new FSMGraphEditor(elements.graphCanvas, {
      cytoscape: cytoscapeLib,
      tipo: tipo,
      edgehandlesConfig: {
        promptTransition: promptTransition,
        onError: function (message) {
          addMessage("error", message);
        },
      },
    });

    // -------------------------------------------------------------
    // Mensajes, pasos y resultados
    // -------------------------------------------------------------
    function updateStepVisibility() {
      if (!lastRender) {
        elements.stepControls.hidden = true;
        return;
      }

      const total = lastRender.stepCount;
      lastRender.sections.forEach(function (section) {
        const index = Number(section.getAttribute("data-step"));
        section.hidden = index >= visibleSteps;
      });

      elements.stepControls.hidden = !stepMode;
      if (stepMode) {
        elements.stepStatus.textContent =
          "Paso " + Math.min(visibleSteps, total) + " de " + total;
        elements.stepPrev.disabled = visibleSteps <= 1;
        elements.stepNext.disabled = visibleSteps >= total;
        elements.stepAll.disabled = visibleSteps >= total;
      }

      if (visibleSteps > lastRender.reducedStep) {
        ensureReducedEditor();
      }
    }

    function ensureReducedEditor() {
      if (reducedEditor || !lastResult || !lastRender) {
        return;
      }
      const canvas = lastRender.reducedCanvas;
      if (!canvas) {
        return;
      }

      let created = null;
      try {
        created = new FSMGraphEditor(canvas, {
          cytoscape: cytoscapeLib,
          tipo: lastResult.reducedModel.tipo,
          readonly: true,
          edgehandlesConfig: false,
        });
        created.loadModel(lastResult.reducedModel);
      } catch (err) {
        if (created && typeof created.destroy === "function") {
          try {
            created.destroy();
          } catch (ignored) {
            // El renderer no llegó a crearse: no hay nada que destruir.
          }
        }
        addMessage(
          "warning",
          "No se pudo dibujar el diagrama de la máquina reducida: " +
            err.message
        );
        return;
      }

      reducedEditor = created;
      if (typeof window !== "undefined" && window.setTimeout) {
        window.setTimeout(function () {
          if (reducedEditor) {
            reducedEditor.fit();
          }
        }, 0);
      } else {
        reducedEditor.fit();
      }
    }

    function runReduce(stepByStep) {
      setConnectMode(false);
      clearMessages();

      const result = FSMReduce.reduce(editor.exportModel());

      if (!result.ok) {
        result.errors.forEach(function (error) {
          addMessage("error", error);
        });
        (result.warnings || []).forEach(function (warning) {
          addMessage("warning", warning);
        });
        hideResults();
        return null;
      }

      result.warnings.forEach(function (warning) {
        addMessage("warning", warning);
      });
      addMessage(
        "ok",
        result.alreadyReduced
          ? "La máquina ya está reducida."
          : "Reducción calculada."
      );

      if (reducedEditor) {
        reducedEditor.destroy();
        reducedEditor = null;
      }

      lastResult = result;
      lastRender = FSMRender.renderAll(elements.results, result);
      elements.results.hidden = false;
      stepMode = !!stepByStep;
      visibleSteps = stepByStep ? 1 : lastRender.stepCount;
      updateStepVisibility();
      return result;
    }

    // -------------------------------------------------------------
    // Tipo de máquina
    // -------------------------------------------------------------
    function updateTypeButtons() {
      elements.typeButtons.forEach(function (button) {
        const value = button.getAttribute("data-tipo");
        button.classList.toggle("red-active", value === tipo);
        button.setAttribute(
          "aria-pressed",
          value === tipo ? "true" : "false"
        );
      });
    }

    function updateToolbar() {
      elements.toggleFinal.hidden = tipo !== "aceptor";
      elements.addTransition.textContent = "+ Transición";
      elements.addTransition.classList.remove("red-active");
    }

    function populateExamples() {
      removeChildren(elements.exampleSelect);
      const list = EXAMPLES[tipo] || [];
      list.forEach(function (example) {
        const option = doc.createElement("option");
        option.value = example.key;
        option.textContent = example.title;
        elements.exampleSelect.appendChild(option);
      });
      if (list.length > 0) {
        elements.exampleSelect.value = list[0].key;
      }
    }

    function applyTipo(next) {
      setConnectMode(false);
      hideTypeConfirm();
      tipo = next;
      editor.setTipo(next);
      updateTypeButtons();
      updateToolbar();
      populateExamples();
      clearMessages();
      addMessage("ok", "Tipo de máquina: " + TIPO_LABEL[next] + ".");
    }

    function showTypeConfirm(next) {
      removeChildren(elements.typeConfirm);
      const message = doc.createElement("span");
      message.className = "red-confirm-message";
      message.textContent =
        "Cambiar de tipo descarta la máquina actual.";
      elements.typeConfirm.appendChild(message);

      const changeButton = doc.createElement("button");
      changeButton.type = "button";
      changeButton.className = "pda-btn pda-btn-primary";
      changeButton.textContent = "Cambiar";
      changeButton.addEventListener("click", function () {
        applyTipo(next);
      });
      elements.typeConfirm.appendChild(changeButton);

      const cancelButton = doc.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "pda-btn pda-btn-ghost";
      cancelButton.textContent = "Cancelar";
      cancelButton.addEventListener("click", function () {
        hideTypeConfirm();
        updateTypeButtons();
      });
      elements.typeConfirm.appendChild(cancelButton);

      elements.typeConfirm.hidden = false;
    }

    function requestTipo(next) {
      if (FSMModel.TIPOS.indexOf(next) === -1 || next === tipo) {
        return;
      }
      const model = editor.exportModel();
      if (!model.estados || model.estados.length === 0) {
        applyTipo(next);
        return;
      }
      showTypeConfirm(next);
    }

    // -------------------------------------------------------------
    // Ejemplos y acciones del editor
    // -------------------------------------------------------------
    function loadSelectedExample() {
      const key = elements.exampleSelect.value;
      const list = EXAMPLES[tipo] || [];
      const example = list.filter(function (candidate) {
        return candidate.key === key;
      })[0];

      if (!example) {
        return null;
      }

      setConnectMode(false);
      hideTypeConfirm();
      editor.loadModel(FSMModel.cloneModel(example.model));
      clearMessages();
      addMessage(
        "ok",
        example.title + " cargado. Presioná «Reducir»."
      );
      return example;
    }

    function setConnectMode(enabled) {
      connectMode = !!enabled;
      if (connectMode) {
        editor.enableConnectMode();
        elements.addTransition.classList.add("red-active");
        elements.addTransition.textContent = "+ Transición (activo)";
      } else {
        editor.disableConnectMode();
        elements.addTransition.classList.remove("red-active");
        elements.addTransition.textContent = "+ Transición";
      }
    }

    elements.addState.addEventListener("click", function () {
      const fields = [
        {
          name: "id",
          label: "Identificador",
          value: editor.nextStateId(),
        },
      ];
      if (tipo === "moore") {
        fields.push({
          name: "salida",
          label: "Salida",
          placeholder: "0",
        });
      }

      modal.open({
        title: "Nuevo estado",
        message:
          tipo === "moore"
            ? "Cada estado Moore lleva una salida de un carácter."
            : null,
        fields: fields,
        submitLabel: "Agregar",
        onSubmit: function (values) {
          editor.addState(values.id.trim(), {
            salida: values.salida,
          });
          clearMessages();
        },
      });
    });

    elements.addTransition.addEventListener("click", function () {
      setConnectMode(!connectMode);
      if (connectMode) {
        addMessage(
          "info",
          "Modo conectar activo: hacé click en el estado origen y después en el destino. Para un auto-bucle, hacé dos clicks en el mismo estado."
        );
      }
    });

    elements.toggleInitial.addEventListener("click", function () {
      const stateId = editor.getSelectedStateId();
      if (!stateId) {
        addMessage(
          "warning",
          "Seleccioná un estado para marcarlo como inicial."
        );
        return;
      }
      setConnectMode(false);
      try {
        editor.toggleInitial(stateId);
        clearMessages();
      } catch (err) {
        addMessage("error", err.message);
      }
    });

    elements.toggleFinal.addEventListener("click", function () {
      const stateId = editor.getSelectedStateId();
      if (!stateId) {
        addMessage(
          "warning",
          "Seleccioná un estado para marcarlo o desmarcarlo como final."
        );
        return;
      }
      setConnectMode(false);
      try {
        editor.toggleFinal(stateId);
        clearMessages();
      } catch (err) {
        addMessage("error", err.message);
      }
    });

    elements.remove.addEventListener("click", function () {
      const stateId = editor.getSelectedStateId();
      const edgeId = editor.getSelectedEdgeId();
      try {
        if (stateId) {
          editor.removeState(stateId);
        } else if (edgeId) {
          editor.removeTransition(edgeId);
        } else {
          addMessage(
            "warning",
            "Seleccioná un estado o una transición para eliminar."
          );
          return;
        }
        clearMessages();
      } catch (err) {
        addMessage("error", err.message);
      }
    });

    elements.resetCurve.addEventListener("click", function () {
      const edgeId = editor.getSelectedEdgeId();
      if (!edgeId) {
        addMessage(
          "warning",
          "Seleccioná una transición para restablecer su curva."
        );
        return;
      }
      try {
        editor.resetEdgeCurve(edgeId);
        clearMessages();
      } catch (err) {
        addMessage("error", err.message);
      }
    });

    elements.clear.addEventListener("click", function () {
      setConnectMode(false);
      editor.clear();
      clearMessages();
      hideResults();
      addMessage("ok", "Editor limpio.");
    });

    elements.loadExample.addEventListener("click", function () {
      loadSelectedExample();
    });

    elements.exampleSelect.addEventListener("change", function () {
      // Sólo selecciona; el usuario decide cuándo cargar.
    });

    elements.typeButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        requestTipo(button.getAttribute("data-tipo"));
      });
    });

    elements.reduce.addEventListener("click", function () {
      runReduce(false);
    });

    elements.step.addEventListener("click", function () {
      runReduce(true);
    });

    elements.stepPrev.addEventListener("click", function () {
      if (!lastRender) {
        return;
      }
      visibleSteps = Math.max(1, visibleSteps - 1);
      updateStepVisibility();
    });

    elements.stepNext.addEventListener("click", function () {
      if (!lastRender) {
        return;
      }
      visibleSteps = Math.min(lastRender.stepCount, visibleSteps + 1);
      updateStepVisibility();
    });

    elements.stepAll.addEventListener("click", function () {
      if (!lastRender) {
        return;
      }
      visibleSteps = lastRender.stepCount;
      updateStepVisibility();
    });

    editor.on("change", function () {
      hideResults();
    });

    editor.on("edgeDoubleClick", function (payload) {
      if (tipo === "mealy") {
        modal.open({
          title: "Editar transición",
          message: "Entrada y salida de un carácter.",
          fields: [
            {
              name: "entrada",
              label: "Entrada",
              value: payload.entrada,
            },
            {
              name: "salida",
              label: "Salida",
              value: payload.salida,
            },
          ],
          submitLabel: "Guardar",
          onSubmit: function (values) {
            editor.updateTransition(payload.edgeId, {
              entrada: values.entrada,
              salida: values.salida,
            });
          },
        });
        return;
      }

      modal.open({
        title: "Editar transición",
        message: "Símbolos separados por coma (un solo carácter cada uno).",
        fields: [
          {
            name: "symbols",
            label: "Símbolo(s)",
            value: payload.symbol,
          },
        ],
        submitLabel: "Guardar",
        onSubmit: function (values) {
          editor.updateTransition(payload.edgeId, {
            symbols: values.symbols,
          });
        },
      });
    });

    // -------------------------------------------------------------
    // Arranque
    // -------------------------------------------------------------
    updateTypeButtons();
    updateToolbar();
    populateExamples();

    const initialExample = (EXAMPLES[tipo] || [])[0];
    if (initialExample) {
      elements.exampleSelect.value = initialExample.key;
      loadSelectedExample();
    }

    return {
      editor: editor,
      runReduce: runReduce,
      loadSelectedExample: loadSelectedExample,
      setTipo: applyTipo,
      getTipo: function () {
        return tipo;
      },
      getResult: function () {
        return lastResult;
      },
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
  if (!root.FSMMain || !document.getElementById("red-graph-canvas")) {
    return;
  }

  function start() {
    root.FSMMain.initApp({
      document: document,
      cytoscapeLib: root.cytoscape,
      edgehandlesLib: root.cytoscapeEdgehandles,
      graphContainer: document.getElementById("red-graph-canvas"),
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
