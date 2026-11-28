/**
 * Parser y validador de gramáticas en Forma Normal de Chomsky (FNC).
 *
 * Entrada (textarea, una producción por línea):
 *   Σ → S
 *   S → SS | XY | XZ
 *   Y → SZ
 *   X → (
 *   Z → )
 *
 * - Acepta → y ->, alternativas con |, y λ / lambda / ε para λ.
 * - Σ (o Sigma) es el símbolo distinguido.
 * - Mayúsculas = no terminales; el resto = terminales.
 * - No convierte a FNC: sólo valida y devuelve errores con línea y motivo.
 *
 * Salida:
 *   {
 *     ok,
 *     productions: [ { lhs, rhs, kind, line, raw } ],
 *     nonterminals, terminals,
 *     startSymbols, hasLambda,
 *     errors:   [ { line, message } ],
 *     warnings: [ { line, message } ]
 *   }
 *
 * kind: "start" (Σ → S) | "lambda" (Σ → λ) | "pair" (A → BC) | "terminal" (A → a).
 *
 * Se expone como módulo UMD: funciona con <script> plano en el navegador
 * (crea window.CYKGrammar) y también con require() en Node (para tests).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CYKGrammar = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const START = "Σ";

  function isNonterminal(symbol) {
    return symbol === START || /^[A-Z]$/.test(symbol);
  }

  function isLambdaText(text) {
    const value = String(text == null ? "" : text).trim();
    return value === "" || value === "λ" || value === "ε" || value.toLowerCase() === "lambda";
  }

  function compareSymbols(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function addUnique(list, value) {
    if (list.indexOf(value) === -1) {
      list.push(value);
    }
  }

  /** Devuelve { index, length } de la primera flecha, o null. */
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

  function normalizeLhs(token) {
    if (token === START || token.toLowerCase() === "sigma") {
      return START;
    }
    if (/^[A-Z]$/.test(token)) {
      return token;
    }
    return null;
  }

  /**
   * Separa una alternativa en símbolos. Los espacios son sólo separadores
   * opcionales: cada carácter es un símbolo (así `SS` y `S S` son lo mismo,
   * y `X → (` funciona sin ambigüedad). Esto mantiene la convención de que
   * cada símbolo ocupa un solo carácter, igual que en ω.
   */
  function tokenizeAlternative(alternative) {
    return Array.from(alternative.replace(/\s+/g, ""));
  }

  function describeRhs(rhs) {
    if (rhs.length === 0) {
      return "λ";
    }
    return rhs.join(" ");
  }

  function parseGrammar(text) {
    const errors = [];
    const warnings = [];
    const productions = [];
    const nonterminals = new Set();
    const terminals = new Set();

    const source = String(text == null ? "" : text);
    const lines = source.split(/\r?\n/);

    function error(line, message) {
      errors.push({ line: line, message: message });
    }

    function addProduction(lhs, rhs, kind, line, raw) {
      productions.push({
        lhs: lhs,
        rhs: rhs,
        kind: kind,
        line: line,
        raw: raw,
      });
    }

    function validateAlternative(lhs, rhs, line, raw, alternative) {
      if (lhs === START) {
        if (rhs.length === 0) {
          addProduction(lhs, rhs, "lambda", line, raw);
          return;
        }
        if (rhs.length === 1 && isNonterminal(rhs[0])) {
          addProduction(lhs, rhs, "start", line, raw);
          return;
        }
        error(
          line,
          "La producción " +
            raw +
            " no está en FNC: Σ solo puede producir un no terminal (Σ → S) o la cadena vacía (Σ → λ)."
        );
        return;
      }

      if (rhs.length === 0) {
        error(
          line,
          "La producción " +
            raw +
            " no está en FNC: solo Σ puede producir la cadena vacía (Σ → λ)."
        );
        return;
      }

      if (rhs.length === 1) {
        if (isNonterminal(rhs[0])) {
          error(
            line,
            "La producción " +
              raw +
              " no está en FNC: las producciones unitarias (A → B) no se permiten; usá A → BC o A → a."
          );
          return;
        }
        addProduction(lhs, rhs, "terminal", line, raw);
        terminals.add(rhs[0]);
        return;
      }

      if (rhs.length === 2) {
        if (!isNonterminal(rhs[0]) || !isNonterminal(rhs[1])) {
          error(
            line,
            "La producción " +
              raw +
              " no está en FNC: en A → BC, B y C deben ser no terminales (mayúsculas)."
          );
          return;
        }
        addProduction(lhs, rhs, "pair", line, raw);
        return;
      }

      error(
        line,
        "La producción " +
          raw +
          " no está en FNC: el lado derecho tiene " +
          rhs.length +
          " símbolos y el máximo es 2."
      );
    }

    lines.forEach(function (rawLine, index) {
      const lineNumber = index + 1;
      const line = rawLine.trim();
      if (line === "") {
        return;
      }

      const arrow = findArrow(line);
      if (!arrow) {
        error(
          lineNumber,
          'Falta la flecha "→" (o "->") entre el lado izquierdo y el derecho.'
        );
        return;
      }

      const lhsRaw = line.slice(0, arrow.index).trim();
      const rhsRaw = line.slice(arrow.index + arrow.length).trim();

      if (lhsRaw === "") {
        error(lineNumber, "Falta el lado izquierdo de la producción.");
        return;
      }

      if (rhsRaw.indexOf("→") !== -1 || rhsRaw.indexOf("->") !== -1) {
        error(lineNumber, "Hay más de una flecha en la línea; usá una sola producción por línea.");
        return;
      }

      const lhs = normalizeLhs(lhsRaw);
      if (lhs === null) {
        if (/^[A-Z]+$/.test(lhsRaw)) {
          error(
            lineNumber,
            'El no terminal "' +
              lhsRaw +
              '" no es válido: cada símbolo debe ser un solo carácter.'
          );
        } else {
          error(
            lineNumber,
            '"' +
              lhsRaw +
              '" no es un no terminal válido: usá una mayúscula (A–Z) o Σ.'
          );
        }
        return;
      }

      if (lhs !== START) {
        nonterminals.add(lhs);
      }

      const alternatives = rhsRaw.split("|");
      alternatives.forEach(function (rawAlternative) {
        const alternative = rawAlternative.trim();

        // Una alternativa vacía (o λ / lambda / ε) representa λ.
        if (isLambdaText(alternative)) {
          validateAlternative(lhs, [], lineNumber, line, alternative);
          return;
        }

        const tokens = tokenizeAlternative(alternative);
        let validTokens = true;

        tokens.forEach(function (token) {
          if (isLambdaText(token)) {
            validTokens = false;
            error(
              lineNumber,
              "La cadena vacía (λ) debe ser la única alternativa de la producción " + line + "."
            );
            return;
          }
          if (token === START) {
            validTokens = false;
            error(
              lineNumber,
              "Σ no puede aparecer en el lado derecho de una producción en FNC."
            );
            return;
          }
          if (Array.from(token).length !== 1) {
            validTokens = false;
            error(
              lineNumber,
              'El símbolo "' +
                token +
                '" no es válido: cada símbolo debe ser un solo carácter (mayúscula = no terminal).'
            );
            return;
          }
          if (isNonterminal(token)) {
            nonterminals.add(token);
          } else {
            terminals.add(token);
          }
        });

        if (validTokens) {
          validateAlternative(lhs, tokens, lineNumber, line, alternative);
        }
      });
    });

    if (productions.length === 0 && errors.length === 0) {
      error(0, "La gramática está vacía: escribí al menos una producción.");
    }

    const startSymbols = [];
    let hasLambda = false;
    productions.forEach(function (production) {
      if (production.lhs === START) {
        if (production.kind === "lambda") {
          hasLambda = true;
        } else if (production.kind === "start") {
          addUnique(startSymbols, production.rhs[0]);
        }
      }
    });
    startSymbols.sort(compareSymbols);

    // Avisos: Σ sin producciones y no terminales usados pero no definidos.
    const hasStartProduction = productions.some(function (production) {
      return production.lhs === START;
    });
    if (productions.length > 0 && !hasStartProduction) {
      warnings.push({
        line: 0,
        message:
          "No hay producciones para Σ (Σ → S o Σ → λ); ninguna cadena podrá aceptarse.",
      });
    }

    const defined = new Set();
    productions.forEach(function (production) {
      if (production.lhs !== START) {
        defined.add(production.lhs);
      }
    });

    const referenced = new Map();
    productions.forEach(function (production) {
      production.rhs.forEach(function (symbol) {
        if (isNonterminal(symbol) && symbol !== START && !referenced.has(symbol)) {
          referenced.set(symbol, production.line);
        }
      });
    });

    referenced.forEach(function (line, symbol) {
      if (!defined.has(symbol)) {
        warnings.push({
          line: line,
          message:
            "El no terminal " +
            symbol +
            " se usa en una producción pero no tiene producciones propias.",
        });
      }
    });

    const sortedNonterminals = Array.from(nonterminals).sort(compareSymbols);
    const sortedTerminals = Array.from(terminals).sort(compareSymbols);

    return {
      ok: errors.length === 0,
      productions: productions,
      nonterminals: sortedNonterminals,
      terminals: sortedTerminals,
      startSymbols: startSymbols,
      hasLambda: hasLambda,
      errors: errors,
      warnings: warnings,
    };
  }

  return {
    parseGrammar: parseGrammar,
    isNonterminal: isNonterminal,
    isLambdaText: isLambdaText,
    describeRhs: describeRhs,
    START: START,
  };
});
