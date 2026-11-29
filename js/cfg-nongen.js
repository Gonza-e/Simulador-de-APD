/**
 * Eliminación de producciones no generativas (apunte SSL3, sección 2.2.4).
 *
 * Una producción no generativa es A → B con A, B ∈ N. Σ → A no se
 * considera no generativa.
 *
 * Construcción del apunte:
 *
 *   M(G) = (Q, N, P', I, F)
 *
 *   Q = { A / A → B ó B → A ∈ P; A, B ∈ N }
 *       (sólo los no terminales que participan de producciones no
 *       generativas; un no terminal como T en T → a no entra en Q)
 *
 *   P' = { A → B / A → B ∈ P }
 *
 *   I = { A ∈ Q / Σ → A ∈ P, ó B → α A β ∈ P con αβ ≠ λ }
 *       (los estados donde puede empezar una secuencia de pasos no
 *       generativos; incluye la secuencia vacía)
 *
 *   F = { A ∈ Q / A → β ∈ P con β ∉ N }
 *       (los estados donde puede terminar una secuencia no generativa)
 *
 * Los caminos simples de M(G) desde I hasta F generan los no terminales
 * nuevos [X1…Xn]; los caminos de longitud 0 se escriben [XX].
 *
 * Reglas de construcción:
 *
 *   Regla 1: cada producción que no contiene símbolos de Q se conserva.
 *
 *   Regla 2: por cada producción generativa que contiene algún símbolo de
 *   Q (en el lado izquierdo o en el derecho) se agregan producciones
 *   U → α0 V1 α1 … Vk αk, donde
 *     U = A                     si A ∉ F
 *         [X…Y] con Y = A       si A ∈ F
 *     Vi = Bi                   si Bi ∉ I
 *          [X…Y] con X = Bi     si Bi ∈ I
 *
 * En el ejemplo del apunte, A → b (sin símbolos de Q en el lado derecho)
 * igual se reescribe como [AA] → b porque A ∈ Q ∩ F.
 *
 * Salida:
 *   {
 *     ok,
 *     grammar,
 *     Q, I, F,
 *     unitProductions,
 *     paths: [{ symbol, states, start, end }],
 *     rule1: [{ lhs, rhs, line, raw }],
 *     rule2Groups: [{ original, generated, added, status }],
 *     rule2Productions,
 *     warnings, errors,
 *     result: { N, T, P, sigma },
 *     resultText,
 *     pathCap
 *   }
 *
 * Se expone como módulo UMD: window.CFGNongen / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cfg-grammar.js"));
  } else {
    root.CFGNongen = factory(root.CFG);
  }
})(typeof self !== "undefined" ? self : this, function (CFG) {
  "use strict";

  const MAX_PATHS = 500;

  function compareSymbols(a, b) {
    return a < b ? -1 : a > b ? 1 : 0;
  }

  function isNonterminal(symbol, sigma) {
    return symbol !== sigma && CFG.isNonterminal(symbol);
  }

  function isUnitProduction(production, sigma) {
    return (
      production.lhs !== sigma &&
      production.rhs.length === 1 &&
      isNonterminal(production.rhs[0], sigma)
    );
  }

  function formatProductions(productions) {
    if (!productions || productions.length === 0) {
      return "∅";
    }
    return "{ " + productions.map(CFG.formatProduction).join(", ") + " }";
  }

  /**
   * Enumera caminos simples desde cualquier estado de starts hasta cualquier
   * estado de finals. Un camino de longitud 0 sólo se registra si el estado
   * pertenece a ambos conjuntos (la secuencia vacía).
   */
  function enumerateSimplePaths(starts, finals, adjacency) {
    const finalSet = new Set(finals);
    const found = [];
    let overflow = false;

    // Sólo tiene sentido recorrer estados desde los que se puede llegar a F.
    const reverse = new Map();
    adjacency.forEach(function (neighbors, from) {
      neighbors.forEach(function (to) {
        if (!reverse.has(to)) {
          reverse.set(to, []);
        }
        reverse.get(to).push(from);
      });
    });

    const canReachFinal = new Set(finals);
    const pending = finals.slice();
    while (pending.length > 0) {
      const state = pending.shift();
      (reverse.get(state) || []).forEach(function (previous) {
        if (!canReachFinal.has(previous)) {
          canReachFinal.add(previous);
          pending.push(previous);
        }
      });
    }

    function walk(start) {
      const path = [start];
      const visited = new Set([start]);

      function step(state) {
        if (overflow) {
          return;
        }

        if (finalSet.has(state)) {
          if (found.length >= MAX_PATHS) {
            overflow = true;
            return;
          }
          found.push(path.slice());
        }

        const nextStates = adjacency.get(state) || [];
        for (let i = 0; i < nextStates.length; i++) {
          const next = nextStates[i];
          if (visited.has(next) || !canReachFinal.has(next)) {
            continue;
          }
          visited.add(next);
          path.push(next);
          step(next);
          path.pop();
          visited.delete(next);
          if (overflow) {
            return;
          }
        }
      }

      step(start);
    }

    starts.forEach(function (start) {
      if (canReachFinal.has(start)) {
        walk(start);
      }
    });
    return { paths: found, overflow: overflow };
  }

  function comparePaths(a, b, startOrder) {
    const aStart = startOrder.has(a[0]) ? startOrder.get(a[0]) : 0;
    const bStart = startOrder.has(b[0]) ? startOrder.get(b[0]) : 0;
    if (aStart !== bStart) {
      return aStart - bStart;
    }
    if (a.length !== b.length) {
      return a.length - b.length;
    }
    for (let i = 0; i < a.length; i++) {
      const diff = compareSymbols(a[i], b[i]);
      if (diff !== 0) {
        return diff;
      }
    }
    return 0;
  }

  function failure(errors, grammar, sigma, extra) {
    return Object.assign(
      {
        ok: false,
        grammar: grammar,
        Q: [],
        I: [],
        F: [],
        unitProductions: [],
        paths: [],
        rule1: [],
        rule2Groups: [],
        rule2Productions: [],
        warnings: [],
        errors: errors,
        result: { N: [], T: [], P: [], sigma: sigma },
        resultText: "",
        pathCap: MAX_PATHS,
      },
      extra || {}
    );
  }

  function analyze(grammar) {
    const sigma = (grammar && grammar.sigma) || CFG.START;
    const sourceP = ((grammar && grammar.P) || []).map(function (
      production,
      id
    ) {
      return {
        id: id,
        lhs: production.lhs,
        rhs: production.rhs.slice(),
        line: production.line,
        raw: production.raw,
      };
    });

    if (sourceP.length === 0) {
      return failure(
        [
          {
            line: 0,
            message:
              "La gramática está vacía: no hay producciones para transformar.",
          },
        ],
        grammar,
        sigma
      );
    }

    const badStart = sourceP.find(function (production) {
      return production.rhs.indexOf(sigma) !== -1;
    });
    if (badStart) {
      return failure(
        [
          {
            line: badStart.line,
            message: "Σ no puede aparecer en el lado derecho de una producción.",
          },
        ],
        grammar,
        sigma
      );
    }

    /* ------------------------------------------------------------------
       Producciones no generativas y Q
       ------------------------------------------------------------------ */
    const unitProductions = sourceP.filter(function (production) {
      return isUnitProduction(production, sigma);
    });

    const QSet = new Set();
    unitProductions.forEach(function (production) {
      QSet.add(production.lhs);
      QSet.add(production.rhs[0]);
    });
    const Q = Array.from(QSet).sort(compareSymbols);

    const adjacency = new Map();
    Q.forEach(function (state) {
      adjacency.set(state, new Set());
    });
    unitProductions.forEach(function (production) {
      adjacency.get(production.lhs).add(production.rhs[0]);
    });
    const adjacencySorted = new Map();
    Q.forEach(function (state) {
      adjacencySorted.set(
        state,
        Array.from(adjacency.get(state)).sort(compareSymbols)
      );
    });

    /* ------------------------------------------------------------------
       I: estados donde empieza una secuencia no generativa
       ------------------------------------------------------------------ */
    const ISet = new Set();

    sourceP.forEach(function (production) {
      if (
        production.lhs === sigma &&
        production.rhs.length === 1 &&
        isNonterminal(production.rhs[0], sigma) &&
        QSet.has(production.rhs[0])
      ) {
        ISet.add(production.rhs[0]);
      }

      if (production.rhs.length >= 2) {
        production.rhs.forEach(function (symbol) {
          if (isNonterminal(symbol, sigma) && QSet.has(symbol)) {
            ISet.add(symbol);
          }
        });
      }
    });

    const I = Array.from(ISet).sort(compareSymbols);

    /* ------------------------------------------------------------------
       F: estados donde termina una secuencia no generativa
       ------------------------------------------------------------------ */
    const FSet = new Set();
    sourceP.forEach(function (production) {
      if (production.lhs === sigma || !QSet.has(production.lhs)) {
        return;
      }
      if (!isUnitProduction(production, sigma)) {
        FSet.add(production.lhs);
      }
    });
    const F = Array.from(FSet).sort(compareSymbols);

    /* ------------------------------------------------------------------
       Caminos simples en M(G), desde I hasta F
       ------------------------------------------------------------------ */
    const enumerated = enumerateSimplePaths(I, F, adjacencySorted);
    const startOrder = new Map();
    I.forEach(function (state, index) {
      startOrder.set(state, index);
    });

    const statePaths = enumerated.paths
      .slice()
      .sort(function (a, b) {
        return comparePaths(a, b, startOrder);
      });

    const paths = statePaths.map(function (states) {
      return {
        symbol:
          states.length === 1
            ? "[" + states[0] + states[0] + "]"
            : "[" + states.join("") + "]",
        states: states,
        start: states[0],
        end: states[states.length - 1],
      };
    });

    if (enumerated.overflow) {
      return failure(
        [
          {
            line: 0,
            message:
              "Hay más de " +
              MAX_PATHS +
              " caminos simples desde I hasta F. La transformación no se aplica automáticamente para no generar una gramática inmanejable; revisá la gramática o reducí las producciones no generativas.",
          },
        ],
        grammar,
        sigma,
        {
          Q: Q,
          I: I,
          F: F,
          unitProductions: unitProductions,
          paths: paths,
        }
      );
    }

    const badSymbol = paths.find(function (path) {
      return !CFG.isNonterminal(path.symbol);
    });
    if (badSymbol) {
      return failure(
        [
          {
            line: 0,
            message:
              'El símbolo nuevo "' +
              badSymbol.symbol +
              '" no se puede representar con la notación de corchetes porque alguno de sus estados ya usa corchetes. Renombrá esos no terminales antes de aplicar este paso.',
          },
        ],
        grammar,
        sigma,
        {
          Q: Q,
          I: I,
          F: F,
          unitProductions: unitProductions,
          paths: paths,
        }
      );
    }

    const pathsByStart = new Map();
    const pathsByEnd = new Map();
    paths.forEach(function (path) {
      if (!pathsByStart.has(path.start)) {
        pathsByStart.set(path.start, []);
      }
      pathsByStart.get(path.start).push(path);
      if (!pathsByEnd.has(path.end)) {
        pathsByEnd.set(path.end, []);
      }
      pathsByEnd.get(path.end).push(path);
    });

    /* ------------------------------------------------------------------
       Reglas 1 y 2
       ------------------------------------------------------------------ */
    function containsQ(production) {
      if (QSet.has(production.lhs)) {
        return true;
      }
      return production.rhs.some(function (symbol) {
        return QSet.has(symbol);
      });
    }

    function productionKey(production) {
      return production.lhs + "\u0000" + production.rhs.join("\u0000");
    }

    function symbolOptions(symbol) {
      if (QSet.has(symbol) && ISet.has(symbol)) {
        return (pathsByStart.get(symbol) || []).map(function (path) {
          return path.symbol;
        });
      }
      return [symbol];
    }

    function lhsOptions(production) {
      if (FSet.has(production.lhs)) {
        return (pathsByEnd.get(production.lhs) || []).map(function (path) {
          return path.symbol;
        });
      }
      return [production.lhs];
    }

    function expand(lhsValues, rhsValues) {
      let combinations = lhsValues.map(function (lhs) {
        return [lhs];
      });

      rhsValues.forEach(function (values) {
        const next = [];
        combinations.forEach(function (combination) {
          values.forEach(function (symbol) {
            next.push(combination.concat([symbol]));
          });
        });
        combinations = next;
      });

      return combinations;
    }

    const rule1 = sourceP.filter(function (production) {
      return !containsQ(production);
    });

    const resultP = [];
    const seen = new Set();

    rule1.forEach(function (production) {
      const key = productionKey(production);
      if (!seen.has(key)) {
        seen.add(key);
        resultP.push(production);
      }
    });

    const rule2Groups = [];
    const rule2Productions = [];

    sourceP.forEach(function (production) {
      if (isUnitProduction(production, sigma) || !containsQ(production)) {
        return;
      }

      const rhsValues = production.rhs.map(symbolOptions);
      const combinations = expand(lhsOptions(production), rhsValues);
      const generated = combinations.map(function (combination) {
        return {
          lhs: combination[0],
          rhs: combination.slice(1),
          line: production.line,
          raw: production.raw,
        };
      });

      const added = [];
      generated.forEach(function (candidate) {
        const key = productionKey(candidate);
        if (!seen.has(key)) {
          seen.add(key);
          resultP.push(candidate);
          added.push(candidate);
        }
      });
      rule2Productions.push.apply(rule2Productions, added);

      rule2Groups.push({
        original: production,
        generated: generated,
        added: added,
        status: generated.length === 0 ? "dropped" : "ok",
      });
    });

    /* ------------------------------------------------------------------
       Resultado y avisos
       ------------------------------------------------------------------ */
    const nonterminals = new Set();
    const terminals = new Set();

    resultP.forEach(function (production) {
      if (production.lhs !== sigma) {
        nonterminals.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (symbol !== sigma && CFG.isNonterminal(symbol)) {
          nonterminals.add(symbol);
        } else {
          terminals.add(symbol);
        }
      });
    });

    const result = {
      N: Array.from(nonterminals).sort(compareSymbols),
      T: Array.from(terminals).sort(compareSymbols),
      P: resultP,
      sigma: sigma,
    };

    const warnings = [];

    if (unitProductions.length === 0) {
      warnings.push({
        line: 0,
        message:
          "La gramática no tiene producciones no generativas (A → B con A, B ∈ N); se conservan todas sus producciones.",
      });
    }

    if (resultP.length === 0) {
      warnings.push({
        line: 0,
        message:
          "No se generaron producciones: no hay caminos simples desde I hasta F que permitan reescribir las producciones.",
      });
    } else {
      const dropped = rule2Groups.filter(function (group) {
        return group.status === "dropped";
      });
      if (dropped.length > 0) {
        warnings.push({
          line: dropped[0].original.line,
          message:
            "Algunas producciones generativas no generaron variantes porque un no terminal del lado derecho no tiene caminos simples hasta F.",
        });
      }
    }

    return {
      ok: true,
      grammar: grammar,
      Q: Q,
      I: I,
      F: F,
      unitProductions: unitProductions,
      paths: paths,
      rule1: rule1,
      rule2Groups: rule2Groups,
      rule2Productions: rule2Productions,
      warnings: warnings,
      errors: [],
      result: result,
      resultText: resultP.length > 0 ? CFG.format(resultP) : "",
      pathCap: MAX_PATHS,
    };
  }

  return {
    analyze: analyze,
    MAX_PATHS: MAX_PATHS,
    formatProductions: formatProductions,
  };
});
