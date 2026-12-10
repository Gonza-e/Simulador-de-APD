/**
 * apdglc-main.js
 * -----------------------------------------------------------------------
 * Integración de la pantalla "APD → GLC".
 *
 * Conecta el editor con el parser existente del APD, el módulo de
 * construcción (apdglc.js) y el render. No contiene lógica de conversión
 * ni reimplementa el parseo.
 *
 * Se expone como módulo UMD: window.APDGLCMain / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../automatas-pila/parser.js"),
      require("./apdglc.js"),
      require("./apdglc-render.js")
    );
  } else {
    root.APDGLCMain = factory(
      root.PDAParser,
      root.APDGLC,
      root.APDGLCRender
    );
  }
})(typeof self !== "undefined" ? self : this, function (
  PDAParser,
  APDGLC,
  APDGLCRender
) {
  "use strict";

  const EXAMPLES = {
    mdp: `1] scan ((,2) ([,3) (),4) (],5)
2] write (a,1)
3] write (b,1)
4] read (a,1)
5] read (b,1)
I = { 1 }
F = { 1 }`,
    mcm: `1] scan (a,2) (b,3) (c,4)
2] write (a,1)
3] write (b,1)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = { 1 }
F = { 4 }`,
    mmi: `1] scan (a,2) (b,3)
2] write (a,1) (a,4)
3] write (b,1) (b,4)
4] scan (a,5) (b,6)
5] read (a,4)
6] read (b,4)
I = { 1 }
F = { 4 }`,
    ej1: `1] write (b,1) (b,2) (b,3)
2] write (a,1) (a,3)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = { 1, 3, 5 }
F = { 5 }`,
    improper: `1] write (b,1) (b,2)
2] write (a,1) (a,5)
3] scan (x,4) (y,5)
4] read (b,3) (b,5)
5] read (a,4)
I = { 1 }
F = { 5 }`,
  };

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("APDGLCMain.initApp necesita un document.");
    }

    const elements = {
      program: doc.getElementById("apdglc-program"),
      example: doc.getElementById("apdglc-example"),
      load: doc.getElementById("apdglc-load"),
      apply: doc.getElementById("apdglc-apply"),
      messages: doc.getElementById("apdglc-messages"),
      improperPanel: doc.getElementById("apdglc-improper-panel"),
      improper: doc.getElementById("apdglc-improper"),
      results: doc.getElementById("apdglc-results"),
      sets: doc.getElementById("apdglc-sets"),
      rules: doc.getElementById("apdglc-rules"),
      grammar: doc.getElementById("apdglc-grammar"),
    };

    Object.keys(elements).forEach(function (key) {
      if (!elements[key]) {
        throw new Error(
          "Falta un elemento de la pantalla APD → GLC (" + key + ")."
        );
      }
    });

    let state = null;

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

    function showErrors(errors) {
      (errors || []).forEach(function (error) {
        addMessage("error", formatLine(error.line) + error.message);
      });
    }

    function showWarnings(warnings) {
      (warnings || []).forEach(function (warning) {
        addMessage("warning", formatLine(warning.line) + warning.message);
      });
    }

    function hideAll() {
      elements.improperPanel.hidden = true;
      elements.results.hidden = true;
      removeChildren(elements.improper);
      removeChildren(elements.sets);
      removeChildren(elements.rules);
      removeChildren(elements.grammar);
    }

    function apply() {
      clearMessages();
      hideAll();
      state = null;

      const text = elements.program.value;
      const model = PDAParser.parseProgram(text);

      if (model.errors.length > 0) {
        showErrors(model.errors);
        return null;
      }

      showWarnings(model.warnings);

      const result = APDGLC.buildGrammar(model);
      showWarnings(result.warnings);

      if (!result.proper) {
        APDGLCRender.renderImproper(elements.improper, result);
        elements.improperPanel.hidden = false;
        addMessage(
          "error",
          "El APD no es propio: no se aplicaron las reglas de la Tabla 2."
        );
        return result;
      }

      state = { model: model, result: result };

      APDGLCRender.renderSets(elements.sets, result);
      APDGLCRender.renderRules(elements.rules, result);
      APDGLCRender.renderGrammar(elements.grammar, result);

      elements.results.hidden = false;
      addMessage(
        "ok",
        "Reglas aplicadas: " + result.total + " producciones en G."
      );

      return result;
    }

    function loadExample() {
      const key = elements.example.value;
      elements.program.value = EXAMPLES[key] || EXAMPLES.mdp;
      return apply();
    }

    elements.load.addEventListener("click", loadExample);
    elements.apply.addEventListener("click", apply);

    elements.program.addEventListener("input", function () {
      state = null;
      clearMessages();
      hideAll();
    });

    elements.program.value = EXAMPLES.mdp;
    elements.example.value = "mdp";
    apply();

    return {
      elements: elements,
      apply: apply,
      loadExample: loadExample,
      getState: function () {
        return state;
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
  if (!root.APDGLCMain || !document.getElementById("apdglc-program")) {
    return;
  }

  function start() {
    root.APDGLCMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
