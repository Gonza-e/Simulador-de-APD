/**
 * AEF-λ → AEF no determinístico (método de 3 tablas).
 *
 *   P'(q, s) = λ[ P( λ[q], s ) ]
 *   F'       = { q / λ[q] ∩ F ≠ ∅ }
 *
 * Módulo puro: no conoce el DOM. Devuelve el AEFND resultante y una traza
 * completa como datos:
 *
 *   {
 *     ok, errors,
 *     model, Q, Sigma, I, F, Fp,
 *     closures: [{ state, set, direct, kind, text, cyclePath }],
 *     closureByState,
 *     table1: { symbols, rows: [{ state, cells, lambda, closure, final }] },
 *     table2: { symbols, rows: [{ state, closure, cells, final }] },
 *     table3: { symbols, rows: [{ state, cells, final }] },
 *     details: [{ state, symbol, text }],
 *     notes: { finals, noLambda },
 *     nfa
 *   }
 *
 * Las celdas de table2 y table3 son { set, origins? , union? }:
 *   - table2.origins = [{ state, destinations }] (aportes de P(r, s));
 *   - table3.union   = conjunto intermedio de la Tabla 2.
 *
 * Se expone como módulo UMD: window.FALambda / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fa-model.js"));
  } else {
    root.FALambda = factory(root.FA);
  }
})(typeof self !== "undefined" ? self : this, function (FA) {
  "use strict";

  const LAMBDA = FA.LAMBDA;

  function formatBraces(states) {
    return "{" + (states || []).join(",") + "}";
  }

  /**
   * Busca un ciclo de transiciones λ alcanzable desde `start`.
   * Devuelve el camino del ciclo, p. ej. ["A","B","A"], o null.
   */
  function findLambdaCycle(model, start) {
    const visited = new Set();
    const stack = [];
    const inStack = new Set();
    let cycle = null;

    function visit(state) {
      visited.add(state);
      stack.push(state);
      inStack.add(state);

      const targets = FA.destinations(model, state, LAMBDA);
      for (let index = 0; index < targets.length; index++) {
        const target = targets[index];

        if (inStack.has(target)) {
          const cycleStart = stack.indexOf(target);
          cycle = stack.slice(cycleStart).concat(target);
          return true;
        }

        if (!visited.has(target) && visit(target)) {
          return true;
        }
      }

      stack.pop();
      inStack.delete(state);
      return false;
    }

    visit(start);
    return cycle;
  }

  function joinNames(names) {
    if (names.length === 0) {
      return "";
    }
    if (names.length === 1) {
      return names[0];
    }
    if (names.length === 2) {
      return names[0] + " y " + names[1];
    }
    return names.slice(0, -1).join(", ") + " y " + names[names.length - 1];
  }

  function closureLine(model, state) {
    const set = FA.closure(model, state);
    const direct = FA.sortStates(
      model,
      FA.destinations(model, state, LAMBDA)
    );
    const cyclePath = findLambdaCycle(model, state);

    if (cyclePath) {
      return {
        state: state,
        set: set,
        direct: direct,
        kind: "cycle",
        text: "λ[" + state + "] = " + formatBraces(set),
        cyclePath: cyclePath,
      };
    }

    if (direct.length === 0) {
      return {
        state: state,
        set: set,
        direct: direct,
        kind: "simple",
        text: "λ[" + state + "] = " + formatBraces(set),
        cyclePath: null,
      };
    }

    const unionOrder = [state];
    direct.forEach(function (target) {
      FA.closure(model, target).forEach(function (reachable) {
        if (unionOrder.indexOf(reachable) === -1) {
          unionOrder.push(reachable);
        }
      });
    });

    let text =
      "λ[" +
      state +
      "] = {" +
      state +
      "} U " +
      direct
        .map(function (target) {
          return "λ[" + target + "]";
        })
        .join(" U ") +
      " = " +
      formatBraces(unionOrder);

    if (unionOrder.join("\u0000") !== set.join("\u0000")) {
      text += " = " + formatBraces(set);
    }

    return {
      state: state,
      set: set,
      direct: direct,
      kind: "recursive",
      text: text,
      cyclePath: null,
    };
  }

  function buildNotes(model, closures, Fp) {
    const finalSet = new Set(model.F);
    const newFinalStates = Fp.filter(function (state) {
      return !finalSet.has(state);
    });

    let finals = null;
    if (newFinalStates.length > 0) {
      const witnesses = FA.sortStates(
        model,
        FA.unionStates(
          model,
          newFinalStates.map(function (state) {
            return FA.closure(model, state).filter(function (reachable) {
              return finalSet.has(reachable);
            });
          })
        )
      );

      const names = joinNames(newFinalStates);
      const witnessPhrase =
        witnesses.length === 1
          ? "un estado final (" + witnesses[0] + ")"
          : "estados finales (" + witnesses.join(", ") + ")";
      const singular = newFinalStates.length === 1;

      finals = {
        states: newFinalStates,
        witnesses: witnesses,
        text:
          names +
          (singular ? " no es final" : " no son finales") +
          " en el AEF-λ, pero su λ-clausura incluye " +
          witnessPhrase +
          ", por eso " +
          (singular ? "es final" : "son finales") +
          " en el AEF resultante.",
      };
    }

    const noLambdaStates = model.Q.filter(function (state) {
      return FA.destinations(model, state, LAMBDA).length === 0;
    });

    let noLambda = null;
    if (noLambdaStates.length > 0) {
      const examples = noLambdaStates
        .map(function (state) {
          return "λ[" + state + "] = " + formatBraces(FA.closure(model, state));
        })
        .join(", ");
      noLambda = {
        states: noLambdaStates,
        text:
          "Si un estado no tiene transiciones λ, su λ-clausura es el estado mismo: " +
          examples +
          ".",
      };
    }

    return { finals: finals, noLambda: noLambda };
  }

  function analyze(model) {
    const errors = [];

    if (!model || !model.Q || model.Q.length === 0) {
      errors.push({
        line: 0,
        message: "El autómata no tiene estados; no se puede construir el AEFND.",
      });
      return { ok: false, errors: errors };
    }

    const Q = model.Q.slice();
    const Sigma = model.Sigma.slice();
    const I = model.I.slice();
    const F = model.F.slice();

    /* ------------------------------------------------------------------
       λ-clausura de cada estado
       ------------------------------------------------------------------ */
    const closures = Q.map(function (state) {
      return closureLine(model, state);
    });

    const closureByState = {};
    closures.forEach(function (entry) {
      closureByState[entry.state] = entry.set;
    });

    const finalSet = new Set(F);
    const Fp = Q.filter(function (state) {
      return closureByState[state].some(function (reachable) {
        return finalSet.has(reachable);
      });
    });
    const FpSet = new Set(Fp);

    /* ------------------------------------------------------------------
       Tabla 1: transiciones directas + λ + λ[] + F
       ------------------------------------------------------------------ */
    const table1 = {
      symbols: Sigma.slice(),
      rows: Q.map(function (state) {
        const cells = {};
        Sigma.forEach(function (symbol) {
          cells[symbol] = FA.sortStates(
            model,
            FA.destinations(model, state, symbol)
          );
        });
        return {
          state: state,
          cells: cells,
          lambda: FA.sortStates(
            model,
            FA.destinations(model, state, LAMBDA)
          ),
          closure: closureByState[state],
          final: FpSet.has(state),
        };
      }),
    };

    /* ------------------------------------------------------------------
       Tabla 2: P(λ[q], s)
       ------------------------------------------------------------------ */
    const table2 = {
      symbols: Sigma.slice(),
      rows: Q.map(function (state) {
        const closure = closureByState[state];
        const cells = {};

        Sigma.forEach(function (symbol) {
          const origins = [];

          closure.forEach(function (reachable) {
            const destinationsForSymbol = FA.sortStates(
              model,
              FA.destinations(model, reachable, symbol)
            );
            if (destinationsForSymbol.length > 0) {
              origins.push({
                state: reachable,
                destinations: destinationsForSymbol,
              });
            }
          });

          cells[symbol] = {
            set: FA.unionStates(
              model,
              origins.map(function (origin) {
                return origin.destinations;
              })
            ),
            origins: origins,
          };
        });

        return {
          state: state,
          closure: closure,
          cells: cells,
          final: FpSet.has(state),
        };
      }),
    };

    /* ------------------------------------------------------------------
       Tabla 3: P'(q, s) = λ[Tabla 2]
       ------------------------------------------------------------------ */
    const table3 = {
      symbols: Sigma.slice(),
      rows: Q.map(function (state, rowIndex) {
        const cells = {};
        const sourceRow = table2.rows[rowIndex];

        Sigma.forEach(function (symbol) {
          const union = sourceRow.cells[symbol].set;
          cells[symbol] = {
            set: FA.closureOfSet(model, union),
            union: union,
          };
        });

        return {
          state: state,
          cells: cells,
          final: FpSet.has(state),
        };
      }),
    };

    /* ------------------------------------------------------------------
       Detalle celda a celda
       ------------------------------------------------------------------ */
    const details = [];

    Q.forEach(function (state, rowIndex) {
      const closure = closureByState[state];
      const sourceRow = table2.rows[rowIndex];

      Sigma.forEach(function (symbol) {
        const union = sourceRow.cells[symbol].set;
        let middle;

        if (union.length === 0) {
          middle = "λ[] = {}";
        } else if (union.length === 1) {
          middle =
            "λ[" +
            union[0] +
            "] = " +
            formatBraces(FA.closure(model, union[0]));
        } else {
          middle =
            "λ[" +
            formatBraces(union) +
            "] = " +
            formatBraces(FA.closureOfSet(model, union));
        }

        details.push({
          state: state,
          symbol: symbol,
          text:
            "λ[P(λ[" +
            state +
            "]," +
            symbol +
            ")] = λ[P(" +
            formatBraces(closure) +
            "," +
            symbol +
            ")] = " +
            middle,
        });
      });
    });

    /* ------------------------------------------------------------------
       AEFND resultante
       ------------------------------------------------------------------ */
    const nfa = FA.createModel();
    nfa.Q = Q.slice();
    nfa.Sigma = Sigma.slice();
    nfa.I = I.slice();
    nfa.F = Fp.slice();

    table3.rows.forEach(function (row) {
      Sigma.forEach(function (symbol) {
        row.cells[symbol].set.forEach(function (destination) {
          FA.addTransition(nfa, row.state, symbol, destination);
        });
      });
    });

    return {
      ok: errors.length === 0,
      errors: errors,
      model: model,
      Q: Q,
      Sigma: Sigma,
      I: I,
      F: F,
      Fp: Fp,
      closures: closures,
      closureByState: closureByState,
      table1: table1,
      table2: table2,
      table3: table3,
      details: details,
      notes: buildNotes(model, closures, Fp),
      nfa: nfa,
    };
  }

  return {
    analyze: analyze,
    formatBraces: formatBraces,
  };
});
