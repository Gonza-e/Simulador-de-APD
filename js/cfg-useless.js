/**
 * Eliminación de producciones inútiles (apunte SSL3, sección II.2.2 / 2.2.3).
 *
 * Dos marcados sucesivos sobre una GLC:
 *
 *   1) Marcado T (terminal-generables):
 *        P0 = N0 = ∅
 *        P(i+1) = { A → α ∈ P / α ∈ (N_i ∪ T)* }
 *        N(i+1) = { A ∈ N ∪ {Σ} / A → α ∈ P(i+1) }
 *      hasta P(i+1) = P_i.  P_T = P(i+1), N_T = N(i+1).
 *
 *   2) Marcado Σ (alcanzables desde el símbolo distinguido):
 *        Q1 = { Σ → α ∈ P_T }
 *        Q(i+1) = Q_i ∪ { A → α ∈ P_T / existe B → βAγ ∈ Q_i }
 *      hasta que no cambie.  P_Σ = Q final.
 *
 * También se acumulan N_i (lados izquierdos de P_i) y M_i (no terminales
 * que aparecen en los lados derechos de Q_i, unidos con M(i-1)).
 *
 * Si Σ ∉ N_T entonces L(G) = ∅ y la gramática resultante es vacía.
 *
 * Salida:
 *   {
 *     ok: true,
 *     grammar,
 *     productions: [{ id, lhs, rhs, line, raw, tLabel, sigmaLabel }],
 *     tIterations:     [{ index, productionIds, nonterminals, stable }],
 *     sigmaIterations: [{ index, productionIds, nonterminals, stable }],
 *     PT, NT, Q, M,
 *     usefulIds, uselessIds,
 *     useful, useless,
 *     emptyLanguage,
 *     result: { N, T, P, sigma },
 *     resultText
 *   }
 *
 * Los ids son índices de `productions` (y del P original), así el render
 * puede resolver una lista de ids contra `productions[id]`.
 *
 * Se expone como módulo UMD: window.CFGUseless / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./cfg-grammar.js"));
  } else {
    root.CFGUseless = factory(root.CFG);
  }
})(typeof self !== "undefined" ? self : this, function (CFG) {
  "use strict";

  function sameSet(a, b) {
    if (a.size !== b.size) {
      return false;
    }
    let equal = true;
    a.forEach(function (value) {
      if (!b.has(value)) {
        equal = false;
      }
    });
    return equal;
  }

  function analyze(grammar) {
    const sigma = (grammar && grammar.sigma) || CFG.START;
    const N = ((grammar && grammar.N) || []).slice();
    const T = ((grammar && grammar.T) || []).slice();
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
    const TSet = new Set(T);

    function isN(symbol) {
      return NSet.has(symbol) || CFG.isNonterminal(symbol);
    }

    function rhsAllowed(rhs, allowedN) {
      return rhs.every(function (symbol) {
        return allowedN.has(symbol) || TSet.has(symbol);
      });
    }

    /* ------------------------------------------------------------------
       Marcado T
       ------------------------------------------------------------------ */
    const tLabels = new Map();
    const tIterations = [];
    let previousP = new Set();
    let previousN = new Set();
    let iteration = 0;
    let stable = false;

    while (!stable) {
      iteration++;

      const ids = [];
      const idSet = new Set();

      P.forEach(function (production) {
        if (rhsAllowed(production.rhs, previousN)) {
          ids.push(production.id);
          idSet.add(production.id);
          if (!tLabels.has(production.id)) {
            tLabels.set(production.id, iteration);
          }
        }
      });

      const currentN = new Set();
      ids.forEach(function (id) {
        currentN.add(P[id].lhs);
      });

      stable = sameSet(idSet, previousP);
      tIterations.push({
        index: iteration,
        productionIds: ids,
        nonterminals: Array.from(currentN),
        stable: stable,
      });

      previousP = idSet;
      previousN = currentN;

      if (iteration > P.length + 2) {
        break;
      }
    }

    const PT = previousP;
    const NT = Array.from(previousN);

    /* ------------------------------------------------------------------
       Marcado Σ
       ------------------------------------------------------------------ */
    const sigmaLabels = new Map();
    const sigmaIterations = [];
    const mSet = new Set();

    let qIds = P.filter(function (production) {
      return production.lhs === sigma && PT.has(production.id);
    }).map(function (production) {
      return production.id;
    });
    let qSet = new Set(qIds);
    let qIteration = 0;
    let qStable = false;

    while (!qStable) {
      qIteration++;

      qIds.forEach(function (id) {
        if (!sigmaLabels.has(id)) {
          sigmaLabels.set(id, qIteration);
        }
        P[id].rhs.forEach(function (symbol) {
          if (isN(symbol)) {
            mSet.add(symbol);
          }
        });
      });

      const next = new Set(qIds);
      qIds.forEach(function (id) {
        P[id].rhs.forEach(function (symbol) {
          if (!isN(symbol)) {
            return;
          }
          P.forEach(function (candidate) {
            if (candidate.lhs === symbol && PT.has(candidate.id)) {
              next.add(candidate.id);
            }
          });
        });
      });

      qStable = next.size === qSet.size;
      sigmaIterations.push({
        index: qIteration,
        productionIds: qIds.slice(),
        nonterminals: Array.from(mSet),
        stable: qStable,
      });

      qSet = next;
      qIds = Array.from(next).sort(function (a, b) {
        return a - b;
      });

      if (qIteration > P.length + 2) {
        break;
      }
    }

    const Q = qIds.slice();
    const M = Array.from(mSet);

    /* ------------------------------------------------------------------
       Resultado
       ------------------------------------------------------------------ */
    const emptyLanguage = !previousN.has(sigma);

    const usefulSet = new Set(Q);
    const usefulIds = P.filter(function (production) {
      return usefulSet.has(production.id);
    }).map(function (production) {
      return production.id;
    });
    const uselessIds = P.filter(function (production) {
      return !usefulSet.has(production.id);
    }).map(function (production) {
      return production.id;
    });

    const productions = P.map(function (production) {
      return {
        id: production.id,
        lhs: production.lhs,
        rhs: production.rhs,
        line: production.line,
        raw: production.raw,
        tLabel: tLabels.has(production.id)
          ? "T" + tLabels.get(production.id)
          : null,
        sigmaLabel: sigmaLabels.has(production.id)
          ? "Σ" + sigmaLabels.get(production.id)
          : null,
      };
    });

    const resultP = emptyLanguage
      ? []
      : P.filter(function (production) {
          return usefulSet.has(production.id);
        }).map(function (production) {
          return { lhs: production.lhs, rhs: production.rhs.slice() };
        });

    const resultN = new Set();
    const resultT = new Set();
    resultP.forEach(function (production) {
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

    function byId(id) {
      return productions[id];
    }

    return {
      ok: true,
      grammar: grammar,
      productions: productions,
      tIterations: tIterations,
      sigmaIterations: sigmaIterations,
      PT: Array.from(PT).sort(function (a, b) {
        return a - b;
      }),
      NT: NT,
      Q: Q,
      M: M,
      usefulIds: usefulIds,
      uselessIds: uselessIds,
      useful: usefulIds.map(byId),
      useless: uselessIds.map(byId),
      emptyLanguage: emptyLanguage,
      result: {
        N: Array.from(resultN).sort(),
        T: Array.from(resultT).sort(),
        P: resultP,
        sigma: sigma,
      },
      resultText: CFG.format(resultP),
    };
  }

  return {
    analyze: analyze,
  };
});
