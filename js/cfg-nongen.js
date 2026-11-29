/**
 * Eliminación de producciones no generativas (A → B con A, B ∈ N).
 *
 * Construcción del apunte:
 *
 *   1) Autómata M(G) = (Q, N, δ, I, F):
 *        Q = no terminales de la gramática (sin Σ)
 *        δ = producciones A → B con A, B ∈ N
 *        I = { A / Σ → A ∈ P }
 *        F = { A / A → α ∈ P y α no es un único no terminal }
 *
 *   2) Por cada camino simple p = X1 … Xk desde un estado inicial hasta
 *      uno final se crea el no terminal [X1…Xk]. Los caminos de longitud
 *      0 se escriben [XX].
 *
 *   3) Regla 1: Σ → [p] por cada camino simple desde I hasta F.
 *      Regla 2: [p] → α′ por cada producción Xk → α que no sea no
 *      generativa, reemplazando cada no terminal B de α por todos los
 *      [q] con q camino simple desde B hasta F (producto cartesiano).
 *
 * Las producciones de Σ que no son no generativas se conservan con el
 * mismo reemplazo de la regla 2. Las producciones no generativas se
 * eliminan: los caminos de longitud 0 son los que representan a un no
 * terminal que ya está en F.
 *
 * Salida:
 *   {
 *     ok,
 *     grammar,
 *     Q, I, F,
 *     unitProductions,       // producciones A → B originales
 *     paths: [{ symbol, states, start, end }],
 *     rule1: [{ lhs, rhs, path }],
 *     startGroups: [{ original, generated, status }],
 *     rule2Groups: [{ symbol, path, groups: [{ original, generated, status }] }],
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

  function isSingleNonterminal(production, sigma) {
    return (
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
        startGroups: [],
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
       Q, I y F
       ------------------------------------------------------------------ */
    const QSet = new Set();
    sourceP.forEach(function (production) {
      if (production.lhs !== sigma) {
        QSet.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (isNonterminal(symbol, sigma)) {
          QSet.add(symbol);
        }
      });
    });
    const Q = Array.from(QSet).sort(compareSymbols);

    const ISet = new Set();
    sourceP.forEach(function (production) {
      if (production.lhs === sigma && isSingleNonterminal(production, sigma)) {
        ISet.add(production.rhs[0]);
      }
    });
    const I = Array.from(ISet).sort(compareSymbols);

    const FSet = new Set();
    sourceP.forEach(function (production) {
      if (production.lhs === sigma) {
        return;
      }
      if (!isSingleNonterminal(production, sigma)) {
        FSet.add(production.lhs);
      }
    });
    const F = Array.from(FSet).sort(compareSymbols);

    /* ------------------------------------------------------------------
       Transiciones de M(G)
       ------------------------------------------------------------------ */
    const adjacency = new Map();
    Q.forEach(function (state) {
      adjacency.set(state, new Set());
    });

    const unitProductions = [];
    sourceP.forEach(function (production) {
      if (production.lhs === sigma) {
        return;
      }
      if (!isSingleNonterminal(production, sigma)) {
        return;
      }
      const target = production.rhs[0];
      if (adjacency.has(production.lhs) && adjacency.has(target)) {
        adjacency.get(production.lhs).add(target);
        unitProductions.push(production);
      }
    });

    const adjacencySorted = new Map();
    Q.forEach(function (state) {
      adjacencySorted.set(
        state,
        Array.from(adjacency.get(state)).sort(compareSymbols)
      );
    });

    /* ------------------------------------------------------------------
       Estados desde los que hace falta enumerar caminos.
       Se parte de I y de los no terminales que aparecen en producciones
       de Σ que no son no generativas. Después se agregan los no
       terminales que aparecen en los lados derechos de las producciones
       no generativas de los estados finales alcanzables.
       ------------------------------------------------------------------ */
    function reachableFrom(start) {
      const seen = new Set([start]);
      const stack = [start];
      while (stack.length > 0) {
        const state = stack.pop();
        const nexts = adjacencySorted.get(state) || [];
        for (let i = 0; i < nexts.length; i++) {
          if (!seen.has(nexts[i])) {
            seen.add(nexts[i]);
            stack.push(nexts[i]);
          }
        }
      }
      return seen;
    }

    const RSet = new Set(ISet);
    sourceP.forEach(function (production) {
      if (
        production.lhs === sigma &&
        !isSingleNonterminal(production, sigma)
      ) {
        production.rhs.forEach(function (symbol) {
          if (isNonterminal(symbol, sigma)) {
            RSet.add(symbol);
          }
        });
      }
    });

    let changed = true;
    while (changed) {
      changed = false;
      Array.from(RSet).forEach(function (start) {
        const reachable = reachableFrom(start);
        reachable.forEach(function (state) {
          if (!FSet.has(state)) {
            return;
          }
          sourceP.forEach(function (production) {
            if (
              production.lhs !== state ||
              isSingleNonterminal(production, sigma)
            ) {
              return;
            }
            production.rhs.forEach(function (symbol) {
              if (isNonterminal(symbol, sigma) && !RSet.has(symbol)) {
                RSet.add(symbol);
                changed = true;
              }
            });
          });
        });
      });
    }

    /* ------------------------------------------------------------------
       Caminos simples
       ------------------------------------------------------------------ */
    const paths = [];
    let overflow = false;
    let pathCount = 0;

    function addPath(states) {
      if (overflow) {
        return;
      }
      pathCount++;
      if (pathCount > MAX_PATHS) {
        overflow = true;
        return;
      }
      const symbol =
        states.length === 1
          ? "[" + states[0] + states[0] + "]"
          : "[" + states.join("") + "]";
      paths.push({
        symbol: symbol,
        states: states.slice(),
        start: states[0],
        end: states[states.length - 1],
      });
    }

    Array.from(RSet)
      .sort(compareSymbols)
      .forEach(function (start) {
        if (overflow) {
          return;
        }
        const visited = new Set();
        const stack = [];

        function dfs(node) {
          if (overflow) {
            return;
          }
          visited.add(node);
          stack.push(node);

          if (FSet.has(node)) {
            addPath(stack);
          }

          if (!overflow) {
            const nexts = adjacencySorted.get(node) || [];
            for (let i = 0; i < nexts.length; i++) {
              if (!visited.has(nexts[i])) {
                dfs(nexts[i]);
                if (overflow) {
                  break;
                }
              }
            }
          }

          stack.pop();
          visited.delete(node);
        }

        dfs(start);
      });

    if (overflow) {
      return failure(
        [
          {
            line: 0,
            message:
              "Hay más de " +
              MAX_PATHS +
              " caminos simples en M(G); la transformación no se puede mostrar completa. Simplificá la gramática.",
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

    paths.sort(function (a, b) {
      const byStart = compareSymbols(a.start, b.start);
      if (byStart !== 0) {
        return byStart;
      }
      if (a.states.length !== b.states.length) {
        return a.states.length - b.states.length;
      }
      return compareSymbols(a.states.join("\u0000"), b.states.join("\u0000"));
    });

    /* ------------------------------------------------------------------
       Validación de los símbolos generados
       ------------------------------------------------------------------ */
    const symbolOwner = new Map();
    const symbolErrors = [];

    paths.forEach(function (path) {
      if (!/^\[[A-ZΣ]+\]$/.test(path.symbol)) {
        symbolErrors.push({
          line: 0,
          message:
            "El camino " +
            path.states.join(" → ") +
            " genera el símbolo " +
            path.symbol +
            ", que no se puede representar con la notación actual (un símbolo compuesto no puede contener corchetes).",
        });
      } else if (QSet.has(path.symbol)) {
        symbolErrors.push({
          line: 0,
          message:
            "El símbolo " +
            path.symbol +
            " ya existe en la gramática y no se puede reutilizar para el camino " +
            path.states.join(" → ") +
            ".",
        });
      } else if (symbolOwner.has(path.symbol)) {
        symbolErrors.push({
          line: 0,
          message:
            "Dos caminos distintos generan el mismo símbolo " + path.symbol + ".",
        });
      } else {
        symbolOwner.set(path.symbol, path);
      }
    });

    if (symbolErrors.length > 0) {
      return failure(symbolErrors, grammar, sigma, {
        Q: Q,
        I: I,
        F: F,
        unitProductions: unitProductions,
        paths: paths,
      });
    }

    const pathsFrom = new Map();
    paths.forEach(function (path) {
      if (!pathsFrom.has(path.start)) {
        pathsFrom.set(path.start, []);
      }
      pathsFrom.get(path.start).push(path);
    });

    /* ------------------------------------------------------------------
       Reglas 1 y 2
       ------------------------------------------------------------------ */
    const seen = new Set();

    /**
     * Reemplaza cada no terminal de `baseRhs` por un camino simple desde
     * ese no terminal hasta F. Devuelve todas las combinaciones.
     */
    function transform(lhs, original, baseRhs) {
      const positions = [];
      baseRhs.forEach(function (symbol, index) {
        if (isNonterminal(symbol, sigma)) {
          positions.push(index);
        }
      });

      const choiceLists = positions.map(function (index) {
        return pathsFrom.get(baseRhs[index]) || [];
      });

      if (
        choiceLists.some(function (list) {
          return list.length === 0;
        })
      ) {
        return { generated: [], status: "dropped" };
      }

      const generated = [];
      const current = [];

      function product(index) {
        if (index === positions.length) {
          const rhs = baseRhs.slice();
          positions.forEach(function (position, k) {
            rhs[position] = current[k].symbol;
          });
          const key = lhs + "\u0000" + rhs.join("\u0000");
          if (!seen.has(key)) {
            seen.add(key);
            generated.push({
              lhs: lhs,
              rhs: rhs,
              original: original,
              choices: positions.map(function (position, k) {
                return {
                  position: position,
                  symbol: baseRhs[position],
                  path: current[k].symbol,
                };
              }),
            });
          }
          return;
        }

        const list = choiceLists[index];
        for (let i = 0; i < list.length; i++) {
          current.push(list[i]);
          product(index + 1);
          current.pop();
        }
      }

      product(0);

      return {
        generated: generated,
        status: generated.length > 0 ? "ok" : "duplicate",
      };
    }

    /* Regla 1: Σ → [p] para cada camino desde I hasta F. */
    const rule1 = [];
    paths.forEach(function (path) {
      if (!ISet.has(path.start)) {
        return;
      }
      const rhs = [path.symbol];
      const key = sigma + "\u0000" + rhs.join("\u0000");
      if (!seen.has(key)) {
        seen.add(key);
        rule1.push({ lhs: sigma, rhs: rhs, path: path });
      }
    });

    /* Producciones de Σ que no son no generativas. */
    const startGroups = [];
    const startProductions = [];

    sourceP.forEach(function (original) {
      if (
        original.lhs !== sigma ||
        isSingleNonterminal(original, sigma)
      ) {
        return;
      }
      const transformed = transform(sigma, original, original.rhs);
      startGroups.push({
        original: original,
        generated: transformed.generated,
        status: transformed.status,
      });
      transformed.generated.forEach(function (production) {
        startProductions.push(production);
      });
    });

    /* Regla 2: producción de cada estado final, con reemplazos. */
    const rule2Groups = [];
    const rule2Productions = [];

    paths.forEach(function (path) {
      const groups = [];

      sourceP.forEach(function (original) {
        if (
          original.lhs !== path.end ||
          isSingleNonterminal(original, sigma)
        ) {
          return;
        }
        const transformed = transform(path.symbol, original, original.rhs);
        groups.push({
          original: original,
          generated: transformed.generated,
          status: transformed.status,
        });
        transformed.generated.forEach(function (production) {
          rule2Productions.push(production);
        });
      });

      rule2Groups.push({
        symbol: path.symbol,
        path: path,
        groups: groups,
      });
    });

    /* ------------------------------------------------------------------
       Gramática resultante
       ------------------------------------------------------------------ */
    const finalP = [];

    rule1.forEach(function (production) {
      finalP.push({ lhs: production.lhs, rhs: production.rhs.slice() });
    });
    startProductions.forEach(function (production) {
      finalP.push({ lhs: production.lhs, rhs: production.rhs.slice() });
    });
    rule2Productions.forEach(function (production) {
      finalP.push({ lhs: production.lhs, rhs: production.rhs.slice() });
    });

    const resultN = new Set();
    const resultT = new Set();

    finalP.forEach(function (production) {
      if (production.lhs !== sigma) {
        resultN.add(production.lhs);
      }
      production.rhs.forEach(function (symbol) {
        if (isNonterminal(symbol, sigma)) {
          resultN.add(symbol);
        } else if (symbol !== sigma) {
          resultT.add(symbol);
        }
      });
    });

    const warnings = [];

    if (unitProductions.length === 0) {
      warnings.push({
        line: 0,
        message:
          "La gramática no tiene producciones no generativas (A → B con A, B ∈ N).",
      });
    }

    if (finalP.length === 0) {
      warnings.push({
        line: 0,
        message:
          "No se generaron producciones: no hay caminos simples desde I hasta F ni producciones de Σ que no sean no generativas.",
      });
    }

    const unproductive = paths.filter(function (path) {
      return !rule2Productions.some(function (production) {
        return production.lhs === path.symbol;
      });
    });

    if (unproductive.length > 0) {
      warnings.push({
        line: 0,
        message:
          "Los símbolos " +
          unproductive
            .map(function (path) {
              return path.symbol;
            })
            .join(", ") +
          " no tienen producciones: esas ramas no generan cadenas de terminales.",
      });
    }

    return {
      ok: true,
      grammar: grammar,
      Q: Q,
      I: I,
      F: F,
      unitProductions: unitProductions.map(function (production) {
        return {
          id: production.id,
          lhs: production.lhs,
          rhs: production.rhs.slice(),
          line: production.line,
          raw: production.raw,
        };
      }),
      paths: paths,
      rule1: rule1,
      startGroups: startGroups,
      rule2Groups: rule2Groups,
      rule2Productions: rule2Productions,
      warnings: warnings,
      errors: [],
      result: {
        N: Array.from(resultN).sort(compareSymbols),
        T: Array.from(resultT).sort(compareSymbols),
        P: finalP,
        sigma: sigma,
      },
      resultText: CFG.format(finalP),
      pathCap: MAX_PATHS,
    };
  }

  return {
    analyze: analyze,
    MAX_PATHS: MAX_PATHS,
    formatProductions: formatProductions,
  };
});
