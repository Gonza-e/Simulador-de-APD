/**
 * Eliminación de producciones λ (apunte SSL3, sección II.2.2 / 2.2.6).
 *
 *   1) ANUL1 = { A / A → λ }
 *      ANUL(i+1) = ANUL_i ∪ { A ∈ N ∪ {Σ} / A → α, α ∈ (ANUL_i)* }
 *      hasta que no cambie. Se registra, para cada no terminal nuevo, la
 *      producción que lo justifica.
 *
 *   2) Por cada producción A → X1 … Xn se generan todas las variantes en
 *      las que cada Xi anulable puede quedar o suprimirse (sin duplicados).
 *      Se eliminan las producciones λ y las variantes que quedarían como
 *      A → λ. Si Σ ∈ ANUL se agrega Σ → λ.
 *
 * Importante: no se eliminan las producciones unitarias que aparecen como
 * efecto lateral (por ejemplo S → S al suprimir una S de SS). Sólo se avisa
 * que puede haber producciones no generativas y que corresponde el paso 3.
 *
 * Salida:
 *   {
 *     ok,
 *     grammar,
 *     anulIterations: [{ index, symbols, newSymbols: [{symbol, production}], stable }],
 *     justifications: [{ symbol, iteration, production }],
 *     ANUL,
 *     expansions: [{ original, variants: [{ rhs, removed, duplicate }], tooMany }],
 *     hasUnit,
 *     warning,
 *     errors,
 *     result: { N, T, P, sigma },
 *     resultText
 *   }
 *
 * Se expone como módulo UMD: window.CFGLambda / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cfg-grammar.js"));
  } else {
    root.CFGLambda = factory(root.CFG);
  }
})(typeof self !== "undefined" ? self : this, function (CFG) {
  "use strict";

  const MAX_ANULABLE_POSITIONS = 14;

  function compareRhs(a, b) {
    const left = a.join("\u0000");
    const right = b.join("\u0000");
    return left < right ? -1 : left > right ? 1 : 0;
  }

  function analyze(grammar) {
    const sigma = (grammar && grammar.sigma) || CFG.START;
    const N = ((grammar && grammar.N) || []).slice();
    const P = ((grammar && grammar.P) || []).map(function (production, id) {
      return {
        id: id,
        lhs: production.lhs,
        rhs: production.rhs.slice(),
        line: production.line,
        raw: production.raw,
      };
    });

    const NSet = new Set(N);
    NSet.add(sigma);

    function isN(symbol) {
      return NSet.has(symbol) || CFG.isNonterminal(symbol);
    }

    /* ------------------------------------------------------------------
       ANUL_i
       ------------------------------------------------------------------ */
    const anul = new Set();
    const order = [];
    const justifications = [];

    function addAnul(symbol, iteration, production) {
      if (anul.has(symbol)) {
        return false;
      }
      anul.add(symbol);
      order.push(symbol);
      const justification = {
        symbol: symbol,
        iteration: iteration,
        production: production,
      };
      justifications.push(justification);
      return true;
    }

    P.forEach(function (production) {
      if (production.rhs.length === 0) {
        addAnul(production.lhs, 1, production);
      }
    });

    const anulIterations = [];
    const firstNewSymbols = justifications
      .filter(function (justification) {
        return justification.iteration === 1;
      })
      .map(function (justification) {
        return {
          symbol: justification.symbol,
          production: justification.production,
        };
      });

    anulIterations.push({
      index: 1,
      symbols: order.slice(),
      newSymbols: firstNewSymbols,
      stable: order.length === 0,
    });

    let iteration = 1;

    if (order.length > 0) {
      while (true) {
        const previous = new Set(anul);
        const newSymbols = [];

        P.forEach(function (production) {
          const allAnulable = production.rhs.every(function (symbol) {
            return previous.has(symbol);
          });
          if (allAnulable && addAnul(production.lhs, iteration + 1, production)) {
            newSymbols.push({
              symbol: production.lhs,
              production: production,
            });
          }
        });

        iteration++;
        const stable = newSymbols.length === 0;
        anulIterations.push({
          index: iteration,
          symbols: order.slice(),
          newSymbols: newSymbols,
          stable: stable,
        });

        if (stable) {
          break;
        }
        if (iteration > P.length + 2) {
          break;
        }
      }
    }

    /* ------------------------------------------------------------------
       Expansión de cada producción
       ------------------------------------------------------------------ */
    const expansions = [];
    let tooMany = null;

    P.forEach(function (original) {
      const positions = [];
      original.rhs.forEach(function (symbol, index) {
        if (anul.has(symbol)) {
          positions.push(index);
        }
      });

      if (positions.length > MAX_ANULABLE_POSITIONS) {
        tooMany = original;
        expansions.push({
          original: original,
          variants: [],
          tooMany: true,
        });
        return;
      }

      const total = Math.pow(2, positions.length);
      const unique = new Map();

      for (let mask = 0; mask < total; mask++) {
        const kept = [];
        for (let index = 0; index < original.rhs.length; index++) {
          const positionIndex = positions.indexOf(index);
          if (positionIndex !== -1 && (mask & (1 << positionIndex))) {
            continue;
          }
          kept.push(original.rhs[index]);
        }
        const key = kept.join("\u0000");
        if (!unique.has(key)) {
          unique.set(key, kept);
        }
      }

      const variants = Array.from(unique.values()).map(function (rhs) {
        return {
          rhs: rhs,
          removed: rhs.length === 0,
          duplicate: false,
        };
      });

      variants.sort(function (a, b) {
        return b.rhs.length - a.rhs.length || compareRhs(a.rhs, b.rhs);
      });

      expansions.push({
        original: original,
        variants: variants,
        tooMany: false,
      });
    });

    /* ------------------------------------------------------------------
       Gramática resultante
       ------------------------------------------------------------------ */
    const finalP = [];
    const seen = new Set();

    expansions.forEach(function (expansion) {
      expansion.variants.forEach(function (variant) {
        if (variant.removed) {
          return;
        }
        const key =
          expansion.original.lhs + "\u0000" + variant.rhs.join("\u0000");
        if (seen.has(key)) {
          variant.duplicate = true;
          return;
        }
        seen.add(key);
        finalP.push({
          lhs: expansion.original.lhs,
          rhs: variant.rhs.slice(),
        });
      });
    });

    if (anul.has(sigma)) {
      const key = sigma + "\u0000";
      if (!seen.has(key)) {
        seen.add(key);
        finalP.push({ lhs: sigma, rhs: [] });
      }
    }

    const hasUnit = finalP.some(function (production) {
      return (
        production.lhs !== sigma &&
        production.rhs.length === 1 &&
        isN(production.rhs[0])
      );
    });

    const resultN = new Set();
    const resultT = new Set();

    finalP.forEach(function (production) {
      if (production.lhs !== sigma) {
        resultN.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (isN(symbol)) {
          if (symbol !== sigma) {
            resultN.add(symbol);
          }
        } else {
          resultT.add(symbol);
        }
      });
    });

    const errors = [];
    if (tooMany) {
      errors.push({
        line: tooMany.line,
        message:
          "La producción " +
          CFG.formatProduction(tooMany) +
          " tiene demasiados símbolos anulables (" +
          tooMany.rhs.length +
          "); la expansión superaría el máximo de combinaciones permitido.",
      });
    }

    return {
      ok: errors.length === 0,
      grammar: grammar,
      anulIterations: anulIterations,
      justifications: justifications,
      ANUL: order.slice(),
      expansions: expansions,
      hasUnit: hasUnit,
      warning: hasUnit
        ? "El resultado puede contener producciones no generativas (por ejemplo S → S); aplicá el paso 3 (eliminación de producciones no generativas)."
        : null,
      errors: errors,
      result: {
        N: Array.from(resultN).sort(),
        T: Array.from(resultT).sort(),
        P: finalP,
        sigma: sigma,
      },
      resultText: CFG.format(finalP),
    };
  }

  return {
    analyze: analyze,
  };
});
