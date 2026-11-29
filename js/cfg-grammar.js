/**
 * Parser genérico de gramáticas libres de contexto (GLC).
 *
 * No valida ninguna forma normal: es la entrada común de las tres
 * transformaciones (inútiles, λ y no generativas).
 *
 * Formato de entrada (una producción por línea):
 *
 *   Σ → S
 *   S → AB | aS | a
 *   A → λ
 *
 * - Acepta → y ->, alternativas con |, y λ / lambda / ε para la cadena vacía.
 * - Σ (o Sigma) es el símbolo distinguido.
 * - Convención: una mayúscula (A–Z) es no terminal; el resto es terminal.
 * - Los símbolos son strings opacos. Los no terminales compuestos que genera
 *   la transformación de no generativas se escriben entre corchetes, p. ej.
 *   [ABC], y cuentan como UN solo símbolo. Así el texto que produce un paso
 *   se puede volver a leer en el paso siguiente sin perder información.
 *
 * Salida:
 *   {
 *     ok,
 *     N,          // no terminales (sin Σ), ordenados
 *     T,          // terminales, ordenados
 *     P,          // [{ lhs, rhs, line, raw, alternative }]
 *     sigma,      // "Σ"
 *     errors:   [{ line, message }],
 *     warnings: [{ line, message }]
 *   }
 *
 * Se expone como módulo UMD: window.CFG en el navegador y require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.CFG = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const START = "Σ";
  const LAMBDA = "λ";
  const ARROW = "→";

  function isBracketSymbol(symbol) {
    return /^\[[A-ZΣ]+\]$/.test(symbol);
  }

  function isNonterminal(symbol) {
    return symbol === START || /^[A-Z]$/.test(symbol) || isBracketSymbol(symbol);
  }

  function isLambdaText(text) {
    const value = String(text == null ? "" : text).trim();
    return (
      value === "" ||
      value === "λ" ||
      value === "ε" ||
      value.toLowerCase() === "lambda"
    );
  }

  function compareSymbols(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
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
    if (/^[A-Z]$/.test(token) || isBracketSymbol(token)) {
      return token;
    }
    return null;
  }

  /**
   * Separa un lado derecho en símbolos. Los espacios son separadores
   * opcionales y se ignoran. Un grupo entre corchetes ([ABC]) es un solo
   * símbolo; el resto se lee carácter por carácter.
   */
  function tokenize(text) {
    const clean = String(text == null ? "" : text).replace(/\s+/g, "");
    const tokens = [];

    for (let i = 0; i < clean.length; i++) {
      const ch = clean.charAt(i);

      if (ch === "[") {
        const end = clean.indexOf("]", i + 1);
        if (end === -1) {
          return {
            error:
              'Falta el corchete de cierre en "' + clean.slice(i) + '".',
          };
        }
        const symbol = clean.slice(i, end + 1);
        if (!isBracketSymbol(symbol)) {
          return {
            error:
              "El símbolo " +
              symbol +
              " no es válido: dentro de los corchetes solo van no terminales (mayúsculas o Σ).",
          };
        }
        tokens.push(symbol);
        i = end;
      } else if (ch === "]") {
        return { error: "Hay un corchete de cierre sin abrir." };
      } else {
        tokens.push(ch);
      }
    }

    return { tokens: tokens };
  }

  function formatRhs(rhs) {
    if (!rhs || rhs.length === 0) {
      return LAMBDA;
    }
    return rhs.join("");
  }

  function formatProduction(production) {
    return production.lhs + " " + ARROW + " " + formatRhs(production.rhs);
  }

  /**
   * Serializa un conjunto de producciones agrupando por lado izquierdo y
   * uniendo las alternativas con "|". El resultado se puede volver a parsear.
   */
  function format(productions) {
    const order = [];
    const groups = new Map();

    (productions || []).forEach(function (production) {
      if (!groups.has(production.lhs)) {
        groups.set(production.lhs, []);
        order.push(production.lhs);
      }
      groups.get(production.lhs).push(production.rhs);
    });

    return order
      .map(function (lhs) {
        const alternatives = groups.get(lhs).map(formatRhs);
        return lhs + " " + ARROW + " " + alternatives.join(" | ");
      })
      .join("\n");
  }

  function parse(text) {
    const errors = [];
    const warnings = [];
    const productions = [];
    const nonterminals = new Set();
    const terminals = new Set();
    const seen = new Map();

    const source = String(text == null ? "" : text);
    const lines = source.split(/\r?\n/);

    function error(line, message) {
      errors.push({ line: line, message: message });
    }

    function addProduction(lhs, rhs, line, raw, alternative) {
      const key = lhs + "\u0000" + rhs.join("\u0000");
      if (seen.has(key)) {
        warnings.push({
          line: line,
          message:
            "La producción " +
            formatProduction({ lhs: lhs, rhs: rhs }) +
            " está repetida (ya aparecía en la línea " +
            seen.get(key) +
            "); se ignora esta segunda aparición.",
        });
        return;
      }
      seen.set(key, line);
      productions.push({
        lhs: lhs,
        rhs: rhs,
        line: line,
        raw: raw,
        alternative: alternative,
      });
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
        error(
          lineNumber,
          "Hay más de una flecha en la línea; usá una producción por línea."
        );
        return;
      }

      const lhs = normalizeLhs(lhsRaw);
      if (lhs === null) {
        if (/^[A-Z]+$/.test(lhsRaw)) {
          error(
            lineNumber,
            'El no terminal "' +
              lhsRaw +
              '" no es válido: cada símbolo debe ser un solo carácter (o un grupo entre corchetes).'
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

        if (isLambdaText(alternative)) {
          addProduction(lhs, [], lineNumber, line, alternative);
          return;
        }

        if (alternative.indexOf("Σ") !== -1 || /sigma/i.test(alternative)) {
          error(
            lineNumber,
            "Σ no puede aparecer en el lado derecho de una producción."
          );
          return;
        }

        const tokenized = tokenize(alternative);
        if (tokenized.error) {
          error(lineNumber, tokenized.error);
          return;
        }

        const tokens = tokenized.tokens;
        let valid = true;

        tokens.forEach(function (token) {
          if (isLambdaText(token)) {
            error(
              lineNumber,
              "La cadena vacía (λ) debe ser la única alternativa de la producción " +
                line +
                "."
            );
            valid = false;
            return;
          }

          if (token === START) {
            error(
              lineNumber,
              "Σ no puede aparecer en el lado derecho de una producción."
            );
            valid = false;
            return;
          }

          if (isNonterminal(token)) {
            nonterminals.add(token);
          } else {
            terminals.add(token);
          }
        });

        if (valid) {
          addProduction(lhs, tokens, lineNumber, line, alternative);
        }
      });
    });

    if (productions.length === 0 && errors.length === 0) {
      error(0, "La gramática está vacía: escribí al menos una producción.");
    }

    if (productions.length > 0) {
      const hasStart = productions.some(function (production) {
        return production.lhs === START;
      });
      if (!hasStart) {
        warnings.push({
          line: 0,
          message:
            "No hay producciones para Σ (el símbolo distinguido); la gramática no tiene símbolo inicial definido.",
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
    }

    return {
      ok: errors.length === 0,
      N: Array.from(nonterminals).sort(compareSymbols),
      T: Array.from(terminals).sort(compareSymbols),
      P: productions,
      sigma: START,
      errors: errors,
      warnings: warnings,
    };
  }

  return {
    parse: parse,
    format: format,
    formatProduction: formatProduction,
    formatRhs: formatRhs,
    isNonterminal: isNonterminal,
    isLambdaText: isLambdaText,
    tokenize: tokenize,
    START: START,
    LAMBDA: LAMBDA,
    ARROW: ARROW,
  };
});
