/**
 * Integración de la pantalla "Gramáticas regulares".
 *
 * Conecta el editor con el parser genérico, el módulo de conversión
 * (gr-linear.js) y el render. No contiene lógica de conversión.
 *
 * Se expone como módulo UMD: window.GRMain / require() en Node (tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("../gramaticas-libres-contexto/cfg-grammar.js"),
      require("./gr-linear.js"),
      require("./gr-render.js")
    );
  } else {
    root.GRMain = factory(root.CFG, root.GRLinear, root.GRRender);
  }
})(typeof self !== "undefined" ? self : this, function (CFG, GRLinear, GRRender) {
  "use strict";

  const EXAMPLES = {
    ej14: `Σ → λ
Σ → aA
Σ → aB
Σ → bB
Σ → a
Σ → b
A → aA
A → aB
B → bB
A → a
B → b`,
    ej14Left: `Σ → λ
A → a
B → a
B → b
Σ → a
Σ → b
A → Aa
B → Aa
B → Bb
Σ → Aa
Σ → Bb`,
    ej4: `Σ → 1B
Σ → 1
A → 1B
B → 0A
A → 1`,
    ej6: `Σ → 1A
Σ → 0B
A → 1A
A → 0B
B → 0B
B → 0`,
  };

  const EXAMPLE_META = {
    ej14: { direction: "auto", word: "aabbb" },
    ej14Left: { direction: "auto", word: "aabbb" },
    ej4: { direction: "auto", word: "101" },
    ej6: { direction: "auto", word: "1000" },
  };

  function initApp(options) {
    const doc =
      (options && options.document) ||
      (typeof document !== "undefined" ? document : null);

    if (!doc) {
      throw new Error("GRMain.initApp necesita un document.");
    }

    const elements = {
      grammar: doc.getElementById("gr-grammar"),
      direction: doc.getElementById("gr-direction"),
      example: doc.getElementById("gr-example"),
      load: doc.getElementById("gr-load"),
      convert: doc.getElementById("gr-convert"),
      messages: doc.getElementById("gr-messages"),
      results: doc.getElementById("gr-results"),
      type: doc.getElementById("gr-type"),
      construction: doc.getElementById("gr-construction"),
      conversion: doc.getElementById("gr-conversion"),
      final: doc.getElementById("gr-final"),
      use: doc.getElementById("gr-use"),
      copy: doc.getElementById("gr-copy"),
      word: doc.getElementById("gr-word"),
      derive: doc.getElementById("gr-derive"),
      derivation: doc.getElementById("gr-derivation"),
      equivalence: doc.getElementById("gr-equivalence"),
      equivalenceOutput: doc.getElementById("gr-equivalence-output"),
    };

    Object.keys(elements).forEach(function (key) {
      if (!elements[key]) {
        throw new Error(
          "Falta un elemento de la pantalla de gramáticas regulares (" +
            key +
            ")."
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

    function updateButtons() {
      const enabled = state !== null;
      elements.use.disabled = !enabled;
      elements.copy.disabled = !enabled;
      elements.derive.disabled = !enabled;
      elements.equivalence.disabled = !enabled;
    }

    function hideResults() {
      elements.results.hidden = true;
      removeChildren(elements.type);
      removeChildren(elements.construction);
      removeChildren(elements.conversion);
      removeChildren(elements.final);
      removeChildren(elements.derivation);
      removeChildren(elements.equivalenceOutput);
    }

    function names() {
      const isRight = state && state.direction === "derecha";
      return {
        sourceName: isRight ? "G" : "G′",
        targetName: isRight ? "G′" : "G",
      };
    }

    function chooseDirection(cls) {
      const selected = elements.direction.value;
      if (selected === "right") {
        return "derecha";
      }
      if (selected === "left") {
        return "izquierda";
      }
      return cls.kind === "izquierda" ? "izquierda" : "derecha";
    }

    function runDerivation() {
      if (!state) {
        return null;
      }

      const word = elements.word.value;
      const source =
        state.direction === "derecha"
          ? GRLinear.deriveRight(state.parsed, word)
          : GRLinear.deriveLeft(state.parsed, word);

      const mirrored =
        source.ok && source.accepted
          ? GRLinear.mirrorDerivation(source, state.conversion)
          : null;

      const labels = names();
      GRRender.renderDerivation(elements.derivation, {
        source: source,
        mirrored: mirrored,
        direction: state.direction,
        sourceName: labels.sourceName,
        targetName: labels.targetName,
      });

      return { source: source, mirrored: mirrored };
    }

    function runEquivalence() {
      if (!state) {
        return null;
      }

      const result = GRLinear.equivalentUpTo(
        state.parsed,
        state.conversion.grammar,
        6
      );
      GRRender.renderEquivalence(
        elements.equivalenceOutput,
        result,
        names()
      );
      return result;
    }

    function convert() {
      clearMessages();
      hideResults();
      state = null;
      updateButtons();

      const parsed = CFG.parse(elements.grammar.value);

      if (!parsed.ok) {
        showWarnings(parsed.warnings);
        showErrors(parsed.errors);
        return null;
      }

      const cls = GRLinear.classify(parsed);
      showWarnings(cls.warnings);

      if (!cls.ok) {
        showErrors(cls.errors);
        return null;
      }

      const direction = chooseDirection(cls);
      const conversion =
        direction === "derecha"
          ? GRLinear.rightToLeft(parsed)
          : GRLinear.leftToRight(parsed);

      if (!conversion.ok) {
        showErrors(conversion.errors);
        return null;
      }

      state = {
        parsed: parsed,
        cls: cls,
        direction: direction,
        conversion: conversion,
      };

      GRRender.renderType(elements.type, {
        kind: cls.kind,
        direction: direction,
        auto: elements.direction.value === "auto",
      });
      GRRender.renderConstruction(elements.construction, direction);
      GRRender.renderConversion(elements.conversion, conversion);
      GRRender.renderFinal(elements.final, conversion);

      addMessage(
        "ok",
        "Conversión realizada: " +
          conversion.rows.length +
          " producciones, " +
          (direction === "derecha" ? "derecha → izquierda." : "izquierda → derecha.")
      );

      elements.results.hidden = false;
      updateButtons();
      runDerivation();

      return state;
    }

    function loadExample() {
      const key = elements.example.value;
      const text = EXAMPLES[key] || EXAMPLES.ej14;
      const meta = EXAMPLE_META[key] || EXAMPLE_META.ej14;

      elements.grammar.value = text;
      elements.direction.value = meta.direction;
      elements.word.value = meta.word;
      return convert();
    }

    function useAsInput() {
      if (!state) {
        return null;
      }

      elements.grammar.value = state.conversion.resultText;
      elements.direction.value =
        state.direction === "derecha" ? "left" : "right";
      return convert();
    }

    function fallbackCopy(text) {
      const helper = doc.createElement("textarea");
      helper.className = "gr-copy-helper";
      helper.value = text;
      helper.setAttribute("readonly", "");
      doc.body.appendChild(helper);
      helper.select();

      let copied = false;
      try {
        copied = doc.execCommand && doc.execCommand("copy");
      } catch (error) {
        copied = false;
      }

      doc.body.removeChild(helper);
      addMessage(
        copied ? "ok" : "warning",
        copied
          ? "Gramática copiada al portapapeles."
          : "No se pudo copiar automáticamente; seleccioná el texto y copialo a mano."
      );
    }

    function copyGrammar() {
      if (!state) {
        return;
      }

      const text = state.conversion.resultText;
      const view = doc.defaultView;
      const clipboard = view && view.navigator && view.navigator.clipboard;

      if (clipboard && typeof clipboard.writeText === "function") {
        clipboard.writeText(text).then(
          function () {
            addMessage("ok", "Gramática copiada al portapapeles.");
          },
          function () {
            fallbackCopy(text);
          }
        );
      } else {
        fallbackCopy(text);
      }
    }

    elements.load.addEventListener("click", loadExample);
    elements.convert.addEventListener("click", convert);
    elements.use.addEventListener("click", useAsInput);
    elements.copy.addEventListener("click", copyGrammar);
    elements.derive.addEventListener("click", runDerivation);
    elements.equivalence.addEventListener("click", runEquivalence);

    elements.word.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        runDerivation();
      }
    });

    elements.grammar.addEventListener("input", function () {
      state = null;
      hideResults();
      updateButtons();
    });

    elements.grammar.value = EXAMPLES.ej14;
    elements.direction.value = "auto";
    elements.example.value = "ej14";
    elements.word.value = "aabbb";
    convert();

    return {
      elements: elements,
      convert: convert,
      loadExample: loadExample,
      useAsInput: useAsInput,
      copyGrammar: copyGrammar,
      runDerivation: runDerivation,
      runEquivalence: runEquivalence,
      getState: function () {
        return state;
      },
      EXAMPLES: EXAMPLES,
      EXAMPLE_META: EXAMPLE_META,
    };
  }

  return {
    initApp: initApp,
    EXAMPLES: EXAMPLES,
    EXAMPLE_META: EXAMPLE_META,
  };
});

// Auto-arranque sólo en el navegador. En Node se llama a initApp con jsdom.
(function (root) {
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }
  if (!root.GRMain || !document.getElementById("gr-grammar")) {
    return;
  }

  function start() {
    root.GRMain.initApp({ document: document });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})(typeof self !== "undefined" ? self : this);
