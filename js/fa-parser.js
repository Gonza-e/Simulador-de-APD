/**
 * Parser del formato de texto de un AEF / AEF-λ.
 *
 * Una transición por línea:
 *
 *   A, a -> B
 *   A, a -> B, C
 *   A, λ -> B
 *
 * y las declaraciones de conjuntos:
 *
 *   I = {A, D}
 *   F = {B}
 *
 * - La transición vacía se escribe λ, lambda o ε.
 * - Los estados son identificadores alfanuméricos.
 * - Los símbolos son un único carácter alfanumérico.
 * - Acepta -> y →.
 *
 * Salida:
 *   {
 *     ok,
 *     model: { Q, Sigma, delta, I, F },
 *     errors:   [{ line, message }],
 *     warnings: [{ line, message }]
 *   }
 *
 * Se expone como módulo UMD: window.FAParser / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fa-model.js"));
  } else {
    root.FAParser = factory(root.FA);
  }
})(typeof self !== "undefined" ? self : this, function (FA) {
  "use strict";

  const LAMBDA = FA.LAMBDA;
  const STATE_PATTERN = /^[A-Za-z0-9]+$/;
  const SYMBOL_PATTERN = /^[A-Za-z0-9]$/;

  function isLambdaText(text) {
    const value = String(text == null ? "" : text).trim();
    return (
      value === LAMBDA ||
      value === "ε" ||
      value.toLowerCase() === "lambda"
    );
  }

  function isState(text) {
    return STATE_PATTERN.test(String(text == null ? "" : text).trim());
  }

  function findArrow(line) {
    const unicodeIndex = line.indexOf("→");
    const asciiIndex = line.indexOf("->");
    if (unicodeIndex === -1 && asciiIndex === -1) {
      return null;
    }
    if (unicodeIndex !== -1 && (asciiIndex === -1 || unicodeIndex < asciiIndex)) {
      return { index: unicodeIndex, length: 1 };
    }
    return { index: asciiIndex, length: 2 };
  }

  function splitList(text) {
    return String(text == null ? "" : text)
      .split(",")
      .map(function (part) {
        return part.trim();
      })
      .filter(function (part) {
        return part !== "";
      });
  }

  function formatSet(items) {
    return "{" + (items || []).join(", ") + "}";
  }

  function compareIdentifiers(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  /**
   * Orden de columnas de símbolos, como en las tablas de la cátedra:
   * las letras van alfabéticamente y los dígitos conservan el orden en que
   * aparecieron (por ejemplo 1, 0 en el ejemplo 1 y 1, 2, 3 en el ejemplo 3).
   */
  function sortSymbols(symbols) {
    const letters = [];
    const digits = [];

    symbols.forEach(function (symbol) {
      if (/^[0-9]$/.test(symbol)) {
        digits.push(symbol);
      } else {
        letters.push(symbol);
      }
    });

    letters.sort(compareIdentifiers);
    return letters.concat(digits);
  }

  function format(model) {
    const lines = [];

    FA.transitions(model).forEach(function (transition) {
      lines.push(
        transition.state +
          ", " +
          transition.symbol +
          " -> " +
          transition.destinations.join(", ")
      );
    });

    lines.push("I = " + formatSet(model.I));
    lines.push("F = " + formatSet(model.F));

    return lines.join("\n");
  }

  function parse(text) {
    const model = FA.createModel();
    const errors = [];
    const warnings = [];
    const seenTransitions = new Map();
    let sawI = false;
    let sawF = false;

    function error(line, message) {
      errors.push({ line: line, message: message });
    }

    function warning(line, message) {
      warnings.push({ line: line, message: message });
    }

    function parseSetValue(lineNumber, label, rawText) {
      let value = String(rawText == null ? "" : rawText).trim();

      if (value === "") {
        error(
          lineNumber,
          "Falta el conjunto de " + label + "; por ejemplo " + label + " = {A}."
        );
        return null;
      }

      if (value.charAt(0) === "{") {
        if (value.charAt(value.length - 1) !== "}") {
          error(
            lineNumber,
            "Falta la llave de cierre en " + label + " = " + value + "."
          );
          return null;
        }
        value = value.slice(1, -1).trim();
      } else if (value.indexOf("}") !== -1) {
        error(lineNumber, "Hay una llave de cierre sin abrir en " + label + ".");
        return null;
      }

      const states = splitList(value);
      const invalid = states.filter(function (state) {
        return !isState(state);
      });

      if (invalid.length > 0) {
        error(
          lineNumber,
          'El estado "' +
            invalid[0] +
            '" no es válido: usá identificadores alfanuméricos.'
        );
        return null;
      }

      return states;
    }

    const source = String(text == null ? "" : text);
    const lines = source.split(/\r?\n/);

    lines.forEach(function (rawLine, index) {
      const lineNumber = index + 1;
      const line = rawLine.trim();

      if (line === "") {
        return;
      }

      const declaration = /^([IiFf])\s*=\s*(.*)$/.exec(line);
      if (declaration) {
        const label = declaration[1].toUpperCase();
        const states = parseSetValue(lineNumber, label, declaration[2]);
        if (states === null) {
          return;
        }

        const target = label === "I" ? model.I : model.F;
        const already = label === "I" ? sawI : sawF;

        states.forEach(function (state) {
          FA.addState(model, state);
          if (target.indexOf(state) === -1) {
            target.push(state);
          }
        });

        if (already) {
          warning(
            lineNumber,
            label +
              " ya se había declarado; se unen los estados de ambas declaraciones."
          );
        }

        if (label === "I") {
          sawI = true;
        } else {
          sawF = true;
        }
        return;
      }

      const arrow = findArrow(line);
      if (!arrow) {
        if (line.indexOf("=") !== -1) {
          error(
            lineNumber,
            'No se reconoce la línea: usá "I = {…}", "F = {…}" o una transición "A, a -> B".'
          );
        } else {
          error(
            lineNumber,
            'Falta la flecha "→" (o "->") entre el estado, el símbolo y el destino.'
          );
        }
        return;
      }

      const lhsRaw = line.slice(0, arrow.index).trim();
      const rhsRaw = line.slice(arrow.index + arrow.length).trim();

      if (lhsRaw === "") {
        error(lineNumber, "Falta el estado y el símbolo antes de la flecha.");
        return;
      }

      if (rhsRaw === "") {
        error(lineNumber, "Falta el destino después de la flecha.");
        return;
      }

      if (rhsRaw.indexOf("→") !== -1 || rhsRaw.indexOf("->") !== -1) {
        error(
          lineNumber,
          "Hay más de una flecha en la línea; usá una transición por línea."
        );
        return;
      }

      const leftParts = lhsRaw.split(",");
      if (leftParts.length !== 2) {
        error(
          lineNumber,
          'Antes de la flecha deben ir el estado y el símbolo separados por una coma: "A, a -> B".'
        );
        return;
      }

      const state = leftParts[0].trim();
      const symbolRaw = leftParts[1].trim();

      if (!isState(state)) {
        error(
          lineNumber,
          'El estado "' +
            state +
            '" no es válido: usá identificadores alfanuméricos.'
        );
        return;
      }

      let symbol;
      if (isLambdaText(symbolRaw)) {
        symbol = LAMBDA;
      } else if (SYMBOL_PATTERN.test(symbolRaw)) {
        symbol = symbolRaw;
      } else {
        error(
          lineNumber,
          'El símbolo "' +
            symbolRaw +
            '" no es válido: debe ser un solo carácter alfanumérico (o λ).'
        );
        return;
      }

      const destinationsRaw = splitList(rhsRaw);
      if (destinationsRaw.length === 0) {
        error(lineNumber, "Falta al menos un estado destino.");
        return;
      }

      const validDestinations = [];
      let valid = true;

      destinationsRaw.forEach(function (destination) {
        if (!isState(destination)) {
          error(
            lineNumber,
            'El estado destino "' +
              destination +
              '" no es válido: usá identificadores alfanuméricos.'
          );
          valid = false;
          return;
        }
        if (validDestinations.indexOf(destination) === -1) {
          validDestinations.push(destination);
        }
      });

      if (!valid) {
        return;
      }

      FA.addState(model, state);
      FA.addSymbol(model, symbol);

      validDestinations.forEach(function (destination) {
        const transitionKey =
          state + "\u0000" + symbol + "\u0000" + destination;
        if (seenTransitions.has(transitionKey)) {
          warning(
            lineNumber,
            "La transición " +
              state +
              ", " +
              symbol +
              " -> " +
              destination +
              " está repetida (ya aparecía en la línea " +
              seenTransitions.get(transitionKey) +
              "); se ignora esta segunda aparición."
          );
          return;
        }
        seenTransitions.set(transitionKey, lineNumber);
        FA.addTransition(model, state, symbol, destination);
      });
    });

    if (model.Q.length === 0) {
      error(
        0,
        "El autómata está vacío: escribí al menos una transición o una declaración de estados."
      );
    }

    if (!sawI) {
      warning(0, "No se declaró I = {…}: el autómata no tiene estado inicial.");
    }
    if (!sawF) {
      warning(0, "No se declaró F = {…}: el autómata no tiene estados finales.");
    }

    model.Q.sort(compareIdentifiers);
    model.Sigma = sortSymbols(model.Sigma);

    return {
      ok: errors.length === 0,
      model: model,
      errors: errors,
      warnings: warnings,
    };
  }

  return {
    parse: parse,
    format: format,
    formatSet: formatSet,
    sortSymbols: sortSymbols,
    isState: isState,
    isLambdaText: isLambdaText,
    LAMBDA: LAMBDA,
  };
});
