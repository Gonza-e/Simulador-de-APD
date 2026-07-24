/**
 * main.js
 * -----------------------------------------------------------------------
 * Conecta todas las piezas construidas en las Partes 1-3:
 *
 *   texto (parser.js)  <-->  grafo (graph-editor.js)  -->  testing (test-runner.js + tree-render.js)
 *
 * Se estructura como una función initApp(deps) con TODAS sus
 * dependencias inyectadas (documento, librería cytoscape, contenedor
 * del grafo, almacenamiento) para poder testear la lógica de sincroni-
 * zación y de la UI de testing con jsdom, dejando el editor gráfico en
 * modo headless en los tests (jsdom no soporta canvas 2D real, así que
 * el dibujo del grafo en sí sólo puede verificarse en un navegador de
 * verdad -- pero toda la lógica de negocio alrededor sí).
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./parser.js"),
      require("./graph-editor.js"),
      require("./test-runner.js"),
      require("./tree-render.js"),
      require("./examples.js")
    );
  } else {
    root.PDAMain = factory(root.PDAParser, root.PDAGraphEditor, root.PDATestRunner, root.PDATreeRender, root.PDAExamples);
  }
})(typeof self !== "undefined" ? self : this, function (PDAParser, PDAGraphEditor, PDATestRunner, PDATreeRender, PDAExamples) {
  "use strict";

  const STORAGE_KEY = "pda-app-program-v1";

  function debounce(fn, ms) {
    let t = null;
    return function (...args) {
      if (t) clearTimeout(t);
      t = setTimeout(() => fn.apply(null, args), ms);
    };
  }

  // Traduce un número de línea (1-based) a {start,end} de caracteres
  // dentro de un textarea, para poder seleccionar esa línea al hacer
  // click en un mensaje de error.
  function lineRange(text, lineNumber) {
    const lines = text.split("\n");
    let start = 0;
    for (let i = 0; i < lineNumber - 1 && i < lines.length; i++) {
      start += lines[i].length + 1;
    }
    const lineText = lines[lineNumber - 1] || "";
    return { start, end: start + lineText.length };
  }

  // -----------------------------------------------------------------
  // Modal genérico minimalista (reemplaza prompt()/alert() nativos,
  // que quedan feos en una app con estilo propio).
  // -----------------------------------------------------------------
  function createModalController(document, rootEl) {
    function open(config) {
      rootEl.innerHTML = "";
      const overlay = document.createElement("div");
      overlay.className = "pda-modal-overlay";

      const box = document.createElement("div");
      box.className = "pda-modal";

      const title = document.createElement("h3");
      title.textContent = config.title;
      box.appendChild(title);

      if (config.message) {
        const msg = document.createElement("p");
        msg.className = "pda-modal-message";
        msg.textContent = config.message;
        box.appendChild(msg);
      }

      const inputs = {};
      (config.fields || []).forEach((field) => {
        const label = document.createElement("label");
        label.className = "pda-modal-field";
        const span = document.createElement("span");
        span.textContent = field.label;
        label.appendChild(span);

        let input;
        if (field.type === "select") {
          input = document.createElement("select");
          (field.options || []).forEach((opt) => {
            const o = document.createElement("option");
            o.value = opt.value;
            o.textContent = opt.label;
            input.appendChild(o);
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
      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.textContent = "Cancelar";
      cancelBtn.className = "pda-btn pda-btn-ghost";
      const okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.textContent = config.submitLabel || "Aceptar";
      okBtn.className = "pda-btn pda-btn-primary";
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);
      box.appendChild(actions);

      overlay.appendChild(box);
      rootEl.appendChild(overlay);

      function close() {
        rootEl.innerHTML = "";
      }

      function submit() {
        const values = {};
        Object.keys(inputs).forEach((k) => (values[k] = inputs[k].value));
        try {
          if (config.onSubmit) config.onSubmit(values);
          close();
        } catch (err) {
          errorLine.textContent = err.message;
        }
      }

      cancelBtn.addEventListener("click", () => {
        close();
        if (config.onCancel) config.onCancel();
      });
      okBtn.addEventListener("click", submit);
      overlay.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter") submit();
        if (ev.key === "Escape") {
          close();
          if (config.onCancel) config.onCancel();
        }
      });

      const firstInput = Object.values(inputs)[0];
      if (firstInput && firstInput.focus) firstInput.focus();

      return { close, submit };
    }

    return { open };
  }

  // -----------------------------------------------------------------
  // App principal
  // -----------------------------------------------------------------
  function initApp(deps) {
    const document = deps.document;
    const storage = deps.storage || {
      _mem: {},
      getItem(k) {
        return Object.prototype.hasOwnProperty.call(this._mem, k) ? this._mem[k] : null;
      },
      setItem(k, v) {
        this._mem[k] = v;
      },
    };

    const el = (id) => document.getElementById(id);

    const modalRoot = el("modal-root");
    const modal = modalRoot ? createModalController(document, modalRoot) : { open: () => {} };

    const graphEditor = new PDAGraphEditor(deps.graphContainer || null, {
      cytoscape: deps.cytoscapeLib,
      edgehandlesConfig:
        deps.graphContainer && deps.enableEdgehandles !== false
          ? {
              promptSymbol: (from, to) =>
                new Promise((resolve) => {
                  modal.open({
                    title: `Transición ${from} → ${to}`,
                    fields: [{ name: "symbol", label: "Símbolo", placeholder: "p.ej. a" }],
                    submitLabel: "Agregar",
                    onSubmit: (values) => resolve(values.symbol),
                    onCancel: () => resolve(null),
                  });
                }),
              onError: (msg) => showToolbarMessage(msg, true),
            }
          : false,
    });

    let currentModel = null; // último modelo válido (instructions/initialStates/finalStates)
    let applyingFromText = false; // guarda contra el loop texto -> grafo -> texto

    // ---------------------------------------------------------------
    // 1) Panel de programa (texto) <-> parser
    // ---------------------------------------------------------------
    const textArea = el("program-text");
    const messagesBox = el("program-messages");

    function renderMessages(errors, warnings) {
      if (!messagesBox) return;
      messagesBox.innerHTML = "";
      if (errors.length === 0 && warnings.length === 0) {
        const ok = document.createElement("div");
        ok.className = "pda-msg pda-msg-ok";
        ok.textContent = "Programa válido.";
        messagesBox.appendChild(ok);
        return;
      }
      errors.forEach((e) => messagesBox.appendChild(buildMessageItem(e, "error")));
      warnings.forEach((w) => messagesBox.appendChild(buildMessageItem(w, "warning")));
    }

    function buildMessageItem(item, kind) {
      const div = document.createElement("div");
      div.className = `pda-msg pda-msg-${kind}`;
      div.textContent = item.line != null ? `Línea ${item.line}: ${item.message}` : item.message;
      if (item.line != null && textArea) {
        div.classList.add("pda-msg-clickable");
        div.addEventListener("click", () => {
          const { start, end } = lineRange(textArea.value, item.line);
          textArea.focus();
          if (textArea.setSelectionRange) textArea.setSelectionRange(start, end);
        });
      }
      return div;
    }

    const persistProgramText = debounce((text) => {
      storage.setItem(STORAGE_KEY, text);
    }, 400);

    function parseAndSync(text) {
      const parsed = PDAParser.parseProgram(text);
      renderMessages(parsed.errors, parsed.warnings);
      if (parsed.errors.length === 0) {
        currentModel = parsed;
        applyingFromText = true;
        graphEditor.loadModel(parsed);
        applyingFromText = false;
      } else {
        currentModel = null;
      }
      persistProgramText(text);
      return parsed;
    }

    const debouncedParse = debounce((text) => parseAndSync(text), 350);

    if (textArea) {
      textArea.addEventListener("input", () => debouncedParse(textArea.value));
    }

    // ---------------------------------------------------------------
    // 2) Grafo -> texto (sentido inverso de la sincronización)
    // ---------------------------------------------------------------
    graphEditor.on("change", (model) => {
      if (applyingFromText) return; // este cambio ya vino del texto; no lo pisemos
      currentModel = model;
      const text = PDAParser.serializeProgram(model);
      if (textArea) textArea.value = text;
      renderMessages([], model.warnings || []);
      persistProgramText(text);
    });

    // Doble click sobre una transición -> pedir el símbolo nuevo.
    graphEditor.on("edgeDoubleClick", ({ edgeId, currentSymbol }) => {
      modal.open({
        title: "Cambiar símbolo de la transición",
        fields: [{ name: "symbol", label: "Símbolo", value: currentSymbol != null ? currentSymbol : "" }],
        submitLabel: "Guardar",
        onSubmit: (values) => {
          graphEditor.setTransitionSymbol(edgeId, values.symbol);
          showToolbarMessage(`Símbolo actualizado a "${values.symbol}".`, false);
        },
      });
    });

    // ---------------------------------------------------------------
    // Barra de herramientas del grafo
    // ---------------------------------------------------------------
    const toolbarMsg = el("graph-toolbar-message");
    function showToolbarMessage(msg, isError) {
      if (!toolbarMsg) return;
      toolbarMsg.textContent = msg;
      toolbarMsg.className = isError ? "pda-msg pda-msg-error" : "pda-msg pda-msg-ok";
    }

    function wireButton(id, handler) {
      const btn = el(id);
      if (btn) btn.addEventListener("click", handler);
      return btn;
    }

    wireButton("btn-add-state", () => {
      modal.open({
        title: "Nuevo estado",
        fields: [
          { name: "id", label: "Identificador", placeholder: "p.ej. 7" },
          {
            name: "type",
            label: "Tipo de instrucción",
            type: "select",
            options: [
              { value: "", label: "(sin asignar todavía)" },
              { value: "scan", label: "scan" },
              { value: "write", label: "write" },
              { value: "read", label: "read" },
            ],
          },
        ],
        submitLabel: "Agregar",
        onSubmit: (values) => {
          graphEditor.addState(values.id, { type: values.type || null });
          showToolbarMessage(`Estado "${values.id}" agregado.`, false);
        },
      });
    });

    wireButton("btn-set-type", () => {
      const id = graphEditor.getSelectedStateId();
      if (!id) return showToolbarMessage("Seleccioná primero un estado del grafo.", true);
      modal.open({
        title: `Tipo de instrucción para "${id}"`,
        fields: [
          {
            name: "type",
            label: "Tipo",
            type: "select",
            options: [
              { value: "scan", label: "scan" },
              { value: "write", label: "write" },
              { value: "read", label: "read" },
            ],
          },
        ],
        submitLabel: "Aplicar",
        onSubmit: (values) => {
          graphEditor.setStateType(id, values.type);
          showToolbarMessage(`Estado "${id}" ahora es de tipo ${values.type}.`, false);
        },
      });
    });

    wireButton("btn-toggle-initial", () => {
      const id = graphEditor.getSelectedStateId();
      if (!id) return showToolbarMessage("Seleccioná primero un estado del grafo.", true);
      graphEditor.toggleInitial(id);
      showToolbarMessage(`Estado "${id}": condición de inicial alternada.`, false);
    });

    wireButton("btn-toggle-final", () => {
      const id = graphEditor.getSelectedStateId();
      if (!id) return showToolbarMessage("Seleccioná primero un estado del grafo.", true);
      graphEditor.toggleFinal(id);
      showToolbarMessage(`Estado "${id}": condición de final alternada.`, false);
    });

    wireButton("btn-relabel", () => {
      const id = graphEditor.getSelectedStateId();
      if (!id) return showToolbarMessage("Seleccioná primero un estado del grafo.", true);
      modal.open({
        title: `Renombrar estado "${id}"`,
        fields: [{ name: "newId", label: "Nuevo identificador", value: id }],
        submitLabel: "Renombrar",
        onSubmit: (values) => {
          graphEditor.relabelState(id, values.newId);
          showToolbarMessage(`Estado renombrado a "${values.newId}".`, false);
        },
      });
    });

    wireButton("btn-delete-selected", () => {
      const stateId = graphEditor.getSelectedStateId();
      const edgeId = graphEditor.getSelectedEdgeId();
      if (stateId) {
        graphEditor.removeState(stateId);
        showToolbarMessage(`Estado "${stateId}" eliminado.`, false);
      } else if (edgeId) {
        graphEditor.removeTransition(edgeId);
        showToolbarMessage("Transición eliminada.", false);
      } else {
        showToolbarMessage("Seleccioná primero un estado, una transición, o el círculo de edición de una curva.", true);
      }
    });

    // Botón "+ Transición": alterna el modo dibujo de cytoscape-edgehandles.
    // Con el modo activado, cada click sobre un estado inicia o completa
    // una transición (en vez de seleccionarlo); clickear el mismo estado
    // dos veces genera un auto-bucle, y se puede repetir tantas veces
    // como se quiera sin mantener el mouse apretado.
    const connectBtn = el("btn-connect-mode");
    let connectModeOn = false;
    wireButton("btn-connect-mode", () => {
      connectModeOn = !connectModeOn;
      if (connectModeOn) {
        graphEditor.enableConnectMode();
        showToolbarMessage("Modo conectar activado: hacé click en un estado y luego en otro (o el mismo, para un bucle).", false);
      } else {
        graphEditor.disableConnectMode();
        showToolbarMessage("Modo conectar desactivado.", false);
      }
      if (connectBtn) connectBtn.classList.toggle("pda-btn-toggled", connectModeOn);
    });

    wireButton("btn-reset-curve", () => {
      const edgeId = graphEditor.getSelectedEdgeId();
      if (!edgeId) return showToolbarMessage("Seleccioná primero una transición para restablecer su curva.", true);
      graphEditor.resetEdgeCurve(edgeId);
      showToolbarMessage("Curva restablecida a la posición automática.", false);
    });

    wireButton("btn-auto-layout", () => {
      graphEditor.runAutoLayout();
    });

    // ---------------------------------------------------------------
    // 3) Ejemplos + import/export de texto
    // ---------------------------------------------------------------
    const exampleSelect = el("example-select");
    if (exampleSelect) {
      PDAExamples.forEach((ex) => {
        const opt = document.createElement("option");
        opt.value = ex.id;
        opt.textContent = ex.name;
        exampleSelect.appendChild(opt);
      });
    }

    function loadExampleById(id) {
      const ex = PDAExamples.find((e) => e.id === id);
      if (!ex) return;
      if (textArea) textArea.value = ex.text;
      parseAndSync(ex.text);
      const desc = el("example-description");
      if (desc) desc.textContent = ex.description;
    }

    wireButton("btn-load-example", () => {
      const id = exampleSelect ? exampleSelect.value : PDAExamples[0].id;
      loadExampleById(id);
    });

    wireButton("btn-export-txt", () => {
      if (!textArea) return;
      const blob = new Blob([textArea.value], { type: "text/plain" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "automata.txt";
      a.click();
      URL.revokeObjectURL(url);
    });

    const fileInput = el("file-import");
    wireButton("btn-import-txt", () => {
      if (fileInput) fileInput.click();
    });
    if (fileInput) {
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (textArea) textArea.value = reader.result;
          parseAndSync(String(reader.result));
        };
        reader.readAsText(file);
      });
    }

    // ---------------------------------------------------------------
    // 4) Panel de testing (single / batch)
    // ---------------------------------------------------------------
    const tabSingleBtn = el("tab-btn-single");
    const tabBatchBtn = el("tab-btn-batch");
    const panelSingle = el("panel-single");
    const panelBatch = el("panel-batch");

    function showTab(which) {
      if (panelSingle) panelSingle.classList.toggle("pda-hidden", which !== "single");
      if (panelBatch) panelBatch.classList.toggle("pda-hidden", which !== "batch");
      if (tabSingleBtn) tabSingleBtn.classList.toggle("pda-tab-active", which === "single");
      if (tabBatchBtn) tabBatchBtn.classList.toggle("pda-tab-active", which === "batch");
    }
    if (tabSingleBtn) tabSingleBtn.addEventListener("click", () => showTab("single"));
    if (tabBatchBtn) tabBatchBtn.addEventListener("click", () => showTab("batch"));

    const singleInput = el("single-input");
    const singleResultBanner = el("single-result-banner");
    const singleTreeContainer = el("single-tree-container");

    function renderSingleBanner(container, result) {
      if (!container) return;
      container.innerHTML = "";
      const banner = document.createElement("div");
      banner.className = result.accepted ? "pda-banner pda-banner-accepted" : "pda-banner pda-banner-rejected";
      banner.textContent = result.accepted
        ? `Aceptado — ${result.acceptingNodeIds.length} camino(s) de aceptación, ${result.totalNodes} configuraciones exploradas.`
        : `Rechazado — ${result.totalNodes} configuraciones exploradas, ninguna terminó en estado final con pila vacía.`;
      if (result.truncated) {
        banner.textContent += " (simulación truncada por el límite de seguridad de pasos)";
      }
      container.appendChild(banner);
    }

    function runSingleTestUI() {
      if (!currentModel) {
        showToolbarMessage("Corregí los errores del programa antes de probar strings.", true);
        return null;
      }
      const value = singleInput ? singleInput.value : "";
      const result = PDATestRunner.runSingleTest(currentModel, value);
      renderSingleBanner(singleResultBanner, result);
      if (singleTreeContainer) PDATreeRender.renderTree(document, singleTreeContainer, result);
      return result;
    }
    wireButton("btn-run-single", runSingleTestUI);

    const batchInput = el("batch-input");
    const batchSummaryContainer = el("batch-summary-container");
    const batchTableContainer = el("batch-table-container");
    const batchTreeContainer = el("batch-tree-container");

    function linesFromTextarea(value) {
      const lines = value.split("\n");
      if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
      return lines;
    }

    function runBatchTestUI() {
      if (!currentModel) {
        showToolbarMessage("Corregí los errores del programa antes de probar strings.", true);
        return null;
      }
      const lines = batchInput ? linesFromTextarea(batchInput.value) : [];
      const batch = PDATestRunner.runBatchTest(currentModel, lines);
      if (batchSummaryContainer) batchSummaryContainer.innerHTML = "";
      if (batchTableContainer) {
        PDATreeRender.renderBatchTable(document, batchTableContainer, batch, {
          onRowClick: (r) => {
            if (batchTreeContainer) PDATreeRender.renderTree(document, batchTreeContainer, r);
          },
        });
      }
      return batch;
    }
    wireButton("btn-run-batch", runBatchTestUI);

    // ---------------------------------------------------------------
    // Arranque: restaurar de localStorage o cargar el primer ejemplo
    // ---------------------------------------------------------------
    function boot() {
      const saved = storage.getItem(STORAGE_KEY);
      if (saved && saved.trim() !== "") {
        if (textArea) textArea.value = saved;
        parseAndSync(saved);
      } else if (PDAExamples.length > 0) {
        loadExampleById(PDAExamples[0].id);
      }
      showTab("single");
    }
    boot();

    // Se expone para tests / debugging desde consola.
    return {
      graphEditor,
      modal,
      parseAndSync,
      loadExampleById,
      runSingleTestUI,
      runBatchTestUI,
      getCurrentModel: () => currentModel,
    };
  }

  return { initApp };
});
