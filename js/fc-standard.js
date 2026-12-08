/**
 * Forma estándar de Greibach — pasos 5 y 6.
 *
 *   5) Eliminar recursión por izquierda (3.3.2):
 *        - handle = primer símbolo del lado derecho;
 *        - grafo de handles X → Y si X → Yα con Y ∈ N;
 *        - SNRI = no terminales que están en un ciclo (Σ nunca);
 *        - M = N − SNRI;
 *        - cada X ∈ SNRI, en orden inverso de aparición:
 *            Paso 1: sustituir handles Y ∈ M por las producciones de Y;
 *            Paso 2: reemplazar X → βi | Xαj por
 *                    X → βi | βi Z, Z → αj | αj Z.
 *
 *   6) Sustituir handles no terminales (3.3.1):
 *        para cada X, en orden de aparición, por rondas: cada X → Yα se
 *        reemplaza por X → βα para cada Y → β actual; después de cada ronda
 *        se eliminan las producciones inútiles.
 *
 * Lógica pura, sin DOM.  Se expone como módulo UMD:
 * window.FCStandard / require() en Node.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fc-bien.js"));
  } else {
    root.FCStandard = factory(root.FCBien);
  }
})(typeof self !== "undefined" ? self : this, function (FCBien) {
  "use strict";

  function productionsFor(productions, lhs) {
    return productions.filter(function (production) {
      return production.lhs === lhs;
    });
  }

  function dedupe(productions) {
    const seen = new Set();
    const result = [];
    productions.forEach(function (production) {
      const key = FCBien.productionKey(production);
      if (seen.has(key)) {
        return;
      }
      seen.add(key);
      result.push(FCBien.cloneProduction(production));
    });
    return result;
  }

  /** Reemplaza todas las producciones de lhs, conservando el lugar del grupo. */
  function replaceGroup(productions, lhs, replacement) {
    const index = productions.findIndex(function (production) {
      return production.lhs === lhs;
    });

    if (index === -1) {
      return productions.concat(replacement.map(FCBien.cloneProduction));
    }

    const before = productions.slice(0, index);
    const after = productions
      .slice(index)
      .filter(function (production) {
        return production.lhs !== lhs;
      });

    return before
      .concat(replacement.map(FCBien.cloneProduction))
      .concat(after.map(FCBien.cloneProduction));
  }

  function handleEdges(grammar) {
    const sigma = grammar.sigma;
    const edges = new Map();

    grammar.N.forEach(function (symbol) {
      edges.set(symbol, []);
    });

    grammar.P.forEach(function (production) {
      if (production.lhs === sigma || production.rhs.length === 0) {
        return;
      }
      const handle = production.rhs[0];
      if (!FCBien.isN(handle, sigma)) {
        return;
      }
      if (!edges.has(production.lhs)) {
        edges.set(production.lhs, []);
      }
      if (edges.get(production.lhs).indexOf(handle) === -1) {
        edges.get(production.lhs).push(handle);
      }
    });

    return edges;
  }

  function findSNRI(grammar) {
    const edges = handleEdges(grammar);
    const snri = new Set();

    grammar.N.forEach(function (start) {
      const visited = new Set();

      function reachesStart(symbol) {
        const neighbours = edges.get(symbol) || [];
        for (let index = 0; index < neighbours.length; index++) {
          const next = neighbours[index];
          if (next === start) {
            return true;
          }
          if (!visited.has(next)) {
            visited.add(next);
            if (reachesStart(next)) {
              return true;
            }
          }
        }
        return false;
      }

      if (reachesStart(start)) {
        snri.add(start);
      }
    });

    return { snri: snri, edges: edges };
  }

  function paso1(symbol, productions, allProductions, mSet) {
    let current = productions.map(FCBien.cloneProduction);
    const substitutions = [];
    let guard = 0;

    while (true) {
      const next = [];
      let changed = false;

      current.forEach(function (production) {
        const handle = production.rhs.length > 0 ? production.rhs[0] : null;

        if (handle === null || !mSet.has(handle)) {
          next.push(FCBien.cloneProduction(production));
          return;
        }

        const replacements = productionsFor(allProductions, handle);

        if (replacements.length === 0) {
          substitutions.push({
            from: FCBien.cloneProduction(production),
            using: null,
            to: null,
            dropped: true,
          });
          changed = true;
          return;
        }

        replacements.forEach(function (replacement) {
          const result = {
            lhs: symbol,
            rhs: replacement.rhs.concat(production.rhs.slice(1)),
          };
          substitutions.push({
            from: FCBien.cloneProduction(production),
            using: FCBien.cloneProduction(replacement),
            to: FCBien.cloneProduction(result),
            dropped: false,
          });
          next.push(result);
          changed = true;
        });
      });

      current = dedupe(next);
      guard++;

      if (!changed || guard > allProductions.length + 10) {
        break;
      }
    }

    return { productions: current, substitutions: substitutions };
  }

  function eliminateLeftRecursion(grammar) {
    const source = FCBien.cloneGrammar(grammar);
    const sigma = source.sigma;

    const found = findSNRI(source);

    if (found.snri.size === 0) {
      return {
        grammar: source,
        aplica: false,
        motivo: "SNRI = ∅: no hay no terminales con recursión por izquierda.",
        detalle: null,
      };
    }

    const order = FCBien.appearanceOrder(source.P, sigma);
    const snriOrder = order
      .filter(function (symbol) {
        return found.snri.has(symbol);
      })
      .reverse();

    const initialM = source.N.filter(function (symbol) {
      return !found.snri.has(symbol);
    });
    const mSet = new Set(initialM);
    const used = FCBien.grammarSymbols(source);

    let productions = source.P.map(FCBien.cloneProduction);
    const xs = [];

    snriOrder.forEach(function (symbol) {
      const mBefore = source.N
        .filter(function (candidate) {
          return mSet.has(candidate);
        })
        .concat(
          Array.from(mSet).filter(function (candidate) {
            return source.N.indexOf(candidate) === -1;
          })
        );

      const before = productionsFor(productions, symbol);
      const step1 = paso1(symbol, before, productions, mSet);

      productions = replaceGroup(productions, symbol, step1.productions);

      const recursive = step1.productions.filter(function (production) {
        return production.rhs.length > 0 && production.rhs[0] === symbol;
      });
      const nonRecursive = step1.productions.filter(function (production) {
        return !(production.rhs.length > 0 && production.rhs[0] === symbol);
      });

      const alphas = recursive.map(function (production) {
        return production.rhs.slice(1);
      });
      const betas = nonRecursive.map(function (production) {
        return production.rhs.slice();
      });

      let helper = null;
      let newXProductions = step1.productions.map(FCBien.cloneProduction);
      let newHelperProductions = [];
      let removed = [];

      if (recursive.length > 0) {
        if (nonRecursive.length === 0) {
          removed = step1.productions.map(FCBien.cloneProduction);
          newXProductions = [];
        } else {
          helper = FCBien.nextLeftName(used);
          used.add(helper);

          newXProductions = [];
          betas.forEach(function (beta) {
            newXProductions.push({ lhs: symbol, rhs: beta.slice() });
            newXProductions.push({ lhs: symbol, rhs: beta.concat([helper]) });
          });

          newHelperProductions = [];
          alphas.forEach(function (alpha) {
            if (alpha.length === 0) {
              return;
            }
            newHelperProductions.push({ lhs: helper, rhs: alpha.slice() });
            newHelperProductions.push({
              lhs: helper,
              rhs: alpha.concat([helper]),
            });
          });
        }
      }

      productions = replaceGroup(productions, symbol, newXProductions);

      newHelperProductions.forEach(function (production) {
        const key = FCBien.productionKey(production);
        const exists = productions.some(function (candidate) {
          return FCBien.productionKey(candidate) === key;
        });
        if (!exists) {
          productions.push(FCBien.cloneProduction(production));
        }
      });

      mSet.add(symbol);
      if (helper) {
        mSet.add(helper);
      }

      const mAfter = source.N
        .filter(function (candidate) {
          return mSet.has(candidate);
        })
        .concat(
          Array.from(mSet).filter(function (candidate) {
            return source.N.indexOf(candidate) === -1;
          })
        );

      xs.push({
        symbol: symbol,
        mBefore: mBefore,
        mAfter: mAfter,
        paso1: {
          substitutions: step1.substitutions,
          result: step1.productions,
        },
        paso2: {
          applies: recursive.length > 0,
          recursive: recursive.map(FCBien.cloneProduction),
          nonRecursive: nonRecursive.map(FCBien.cloneProduction),
          alphas: alphas,
          betas: betas,
          helper: helper,
          removed: removed.map(FCBien.cloneProduction),
          added: newHelperProductions.map(FCBien.cloneProduction),
        },
        result: productionsFor(productions, symbol),
      });
    });

    const beforeUseless = FCBien.normalizeGrammar(productions, sigma);
    const useless = FCBien.eliminateUseless(beforeUseless);
    const result = useless.grammar;
    const removedByUseless = FCBien.diffProductions(
      beforeUseless.P,
      result.P
    ).eliminadas;

    return {
      grammar: result,
      aplica: true,
      motivo: null,
      detalle: {
        order: order,
        snri: Array.from(found.snri),
        initialM: initialM,
        xs: xs,
        useless: {
          aplica: useless.aplica,
          motivo: useless.motivo,
          removed: removedByUseless,
        },
      },
    };
  }

  function substituteHandles(grammar) {
    const source = FCBien.cloneGrammar(grammar);
    const sigma = source.sigma;

    const nonSigma = source.P.filter(function (production) {
      return production.lhs !== sigma;
    });

    const allTerminalHandles =
      nonSigma.length === 0 ||
      nonSigma.every(function (production) {
        return (
          production.rhs.length > 0 &&
          !FCBien.isN(production.rhs[0], sigma)
        );
      });

    if (allTerminalHandles) {
      return {
        grammar: source,
        aplica: false,
        motivo: "Todas las producciones ya empiezan con un terminal.",
        detalle: null,
      };
    }

    const order = FCBien.appearanceOrder(source.P, sigma);
    let productions = source.P.map(FCBien.cloneProduction);
    const xs = [];
    let guard = 0;

    order.forEach(function (symbol) {
      if (productionsFor(productions, symbol).length === 0) {
        return;
      }

      const rounds = [];

      while (true) {
        const before = productionsFor(productions, symbol);
        const handles = before.filter(function (production) {
          return (
            production.rhs.length > 0 &&
            FCBien.isN(production.rhs[0], sigma)
          );
        });

        if (handles.length === 0) {
          break;
        }

        const next = [];
        const substitutions = [];

        before.forEach(function (production) {
          const isHandle =
            production.rhs.length > 0 &&
            FCBien.isN(production.rhs[0], sigma);

          if (!isHandle) {
            next.push(FCBien.cloneProduction(production));
            return;
          }

          const handle = production.rhs[0];
          const replacements = productionsFor(productions, handle);

          if (replacements.length === 0) {
            substitutions.push({
              from: FCBien.cloneProduction(production),
              using: null,
              to: null,
              dropped: true,
            });
            return;
          }

          replacements.forEach(function (replacement) {
            const result = {
              lhs: symbol,
              rhs: replacement.rhs.concat(production.rhs.slice(1)),
            };
            next.push(result);
            substitutions.push({
              from: FCBien.cloneProduction(production),
              using: FCBien.cloneProduction(replacement),
              to: FCBien.cloneProduction(result),
              dropped: false,
            });
          });
        });

        const deduped = dedupe(next);
        const replaced = FCBien.normalizeGrammar(
          replaceGroup(productions, symbol, deduped),
          sigma
        );
        const useless = FCBien.eliminateUseless(replaced);
        const after = useless.grammar;
        const removed = FCBien.diffProductions(
          replaced.P,
          after.P
        ).eliminadas;

        rounds.push({
          symbol: symbol,
          round: rounds.length + 1,
          before: before,
          substitutions: substitutions,
          after: productionsFor(after.P, symbol),
          removedByUseless: removed,
        });

        productions = after.P;
        guard++;

        const afterProds = productionsFor(productions, symbol);
        if (afterProds.length === 0) {
          break;
        }
        if (
          FCBien.sameProductionSet(before, afterProds) &&
          removed.length === 0
        ) {
          break;
        }
        if (guard > source.P.length + 10) {
          break;
        }
      }

      xs.push({
        symbol: symbol,
        rounds: rounds,
        result: productionsFor(productions, symbol),
      });
    });

    return {
      grammar: FCBien.normalizeGrammar(productions, sigma),
      aplica: true,
      motivo: null,
      detalle: {
        order: order,
        xs: xs,
      },
    };
  }

  return {
    findSNRI: findSNRI,
    eliminateLeftRecursion: eliminateLeftRecursion,
    substituteHandles: substituteHandles,
  };
});
