/**
 * fa-subset.js
 * -----------------------------------------------------------------------
 * Construcción por conjuntos accesibles de un AEFND → AEFD.
 *
 *   M  = (Q, S, P, I, F)   AEF no determinístico, sin transiciones λ
 *   Md = (Qd, S, Pd, Id, Fd)
 *
 *   X[λ]  = I
 *   X[σs] = { q' / q –s→ q' para algún q ∈ X[σ] }
 *
 * Devuelve, además del AEFD, la traza completa de la resolución manual:
 *
 *   - sets[]  : conjuntos descubiertos, en orden de descubrimiento
 *   - steps[] : cada par (conjunto, símbolo) con su sucesor y si es nuevo
 *   - tree    : árbol de conjuntos de izquierda a derecha (con hojas
 *               repetidas marcadas "ya analizado")
 *   - table   : tabla del AEFD
 *   - notas   : justificación de cada final y del estado trampa ∅
 *
 * Es un módulo puro (no conoce el DOM). Se expone como UMD:
 * window.FASubset / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("../automatas-finitos/fa-model.js"));
  } else {
    root.FASubset = factory(root.FA);
  }
})(typeof self !== "undefined" ? self : this, function (FA) {
  "use strict";

  const MAX_SETS = 128;
  const SYMBOL_PATTERN = /^[A-Za-z0-9]$/;

  function keyOf(states) {
    return (states || []).join("\u0000");
  }

  /** Rótulo dentro del árbol: el vacío se escribe {}. */
  function formatTreeLabel(states) {
    return "{" + (states || []).join(",") + "}";
  }

  /** Rótulo de estado del AEFD: unitario → nombre, vacío → ∅, resto {A,B}. */
  function formatStateLabel(states) {
    if (!states || states.length === 0) {
      return "∅";
    }
    if (states.length === 1) {
      return states[0];
    }
    return "{" + states.join(",") + "}";
  }

  function pendingSymbols(model) {
    const symbols = [];
    model.delta.forEach(function (destinations, transitionKey) {
      const separator = transitionKey.indexOf("\u0000");
      const symbol = transitionKey.slice(separator + 1);
      if (symbol !== FA.LAMBDA && symbols.indexOf(symbol) === -1) {
        symbols.push(symbol);
      }
    });
    return symbols;
  }

  function validate(model) {
    const errors = [];

    if (!model || !model.Q || model.Q.length === 0) {
      errors.push("El autómata no tiene estados.");
    }
    if (!model || !model.I || model.I.length === 0) {
      errors.push("El autómata no tiene estado inicial.");
    }

    if (model && model.delta) {
      model.delta.forEach(function (destinations, transitionKey) {
        const separator = transitionKey.indexOf("\u0000");
        const state = transitionKey.slice(0, separator);
        const symbol = transitionKey.slice(separator + 1);

        if (symbol === FA.LAMBDA) {
          errors.push(
            'La transición "' +
              state +
              ', λ" usa una transición vacía: usá el simulador AEF-λ → AEFND.'
          );
          return;
        }

        if (!SYMBOL_PATTERN.test(symbol)) {
          errors.push(
            'El símbolo "' +
              symbol +
              '" no es válido: debe ser un solo carácter alfanumérico.'
          );
        }
      });
    }

    return errors;
  }

  function successorOf(model, states, symbol) {
    const result = [];
    (states || []).forEach(function (state) {
      FA.destinations(model, state, symbol).forEach(function (destination) {
        if (result.indexOf(destination) === -1) {
          result.push(destination);
        }
      });
    });
    return FA.sortStates(model, result);
  }

  function subsetConstruction(nfa) {
    const errors = validate(nfa);
    if (errors.length > 0) {
      return {
        ok: false,
        errors: errors,
        warnings: [],
        nfa: nfa || null,
        dfa: null,
        sigma: [],
        initial: null,
        sets: [],
        steps: [],
        tree: { nodes: [], edges: [], rootId: null },
        table: { symbols: [], rows: [] },
        finalReasons: [],
        trapNote: null,
        incomplete: false,
        maxSets: MAX_SETS,
      };
    }

    const warnings = [];
    const sigma = pendingSymbols(nfa).sort(function (a, b) {
      return a < b ? -1 : a > b ? 1 : 0;
    });

    const startStates = FA.sortStates(nfa, nfa.I);
    const startKey = keyOf(startStates);
    const sets = [];
    const setByKey = new Map();
    const treeNodes = [];
    const treeEdges = [];
    const steps = [];

    let setCounter = 0;
    let nodeCounter = 0;
    let edgeCounter = 0;
    let stepCounter = 0;
    let incomplete = false;

    function addSet(states, discoveredAtStep) {
      const set = {
        id: "S" + setCounter++,
        key: keyOf(states),
        states: states.slice(),
        treeLabel: formatTreeLabel(states),
        label: formatStateLabel(states),
        final: states.some(function (state) {
          return nfa.F.indexOf(state) !== -1;
        }),
        trap: states.length === 0,
        start: setCounter === 1,
        discoveredAtStep: discoveredAtStep,
      };
      sets.push(set);
      setByKey.set(set.key, set);
      return set;
    }

    function addTreeNode(set, stepIndex, repeat, parentId, depth) {
      const node = {
        id: "n" + nodeCounter++,
        label: set.treeLabel,
        states: set.states.slice(),
        setKey: set.key,
        setId: set.id,
        repeat: !!repeat,
        analyzed: !!repeat,
        final: set.final,
        trap: set.trap,
        stepIndex: stepIndex,
        parentId: parentId == null ? null : parentId,
        depth: depth,
        childrenIds: [],
      };
      treeNodes.push(node);
      return node;
    }

    function addTreeEdge(fromId, toId, symbol, stepIndex, isNew) {
      const edge = {
        id: "te" + edgeCounter++,
        from: fromId,
        to: toId,
        symbol: symbol,
        stepIndex: stepIndex,
        isNew: !!isNew,
      };
      treeEdges.push(edge);
      return edge;
    }

    const startSet = addSet(startStates, null);
    const rootNode = addTreeNode(startSet, null, false, null, 0);
    const queue = [{ set: startSet, node: rootNode }];

    while (queue.length > 0 && !incomplete) {
      const current = queue.shift();
      current.node.expanded = true;

      for (let index = 0; index < sigma.length; index++) {
        const symbol = sigma[index];
        const successor = successorOf(nfa, current.set.states, symbol);
        const successorKey = keyOf(successor);
        let set = setByKey.get(successorKey);
        let isNew = false;

        if (!set) {
          if (sets.length >= MAX_SETS) {
            incomplete = true;
            break;
          }
          isNew = true;
          set = addSet(successor, stepCounter);
        }

        const childNode = addTreeNode(
          set,
          stepCounter,
          !isNew,
          current.node.id,
          current.node.depth + 1
        );
        current.node.childrenIds.push(childNode.id);

        const treeEdge = addTreeEdge(
          current.node.id,
          childNode.id,
          symbol,
          stepCounter,
          isNew
        );

        steps.push({
          index: stepCounter,
          fromSetId: current.set.id,
          fromLabel: current.set.treeLabel,
          symbol: symbol,
          toSetId: set.id,
          toLabel: set.treeLabel,
          isNew: isNew,
          treeEdgeId: treeEdge.id,
          treeNodeId: childNode.id,
        });

        stepCounter++;

        if (isNew) {
          queue.push({ set: set, node: childNode });
        }
      }
    }

    if (sigma.length === 0) {
      warnings.push(
        "El alfabeto está vacío: el AEFD tiene un solo estado (el conjunto inicial)."
      );
    }

    if (incomplete) {
      warnings.push(
        "Construcción incompleta: se alcanzó el tope de " +
          MAX_SETS +
          " conjuntos accesibles."
      );
    }

    const dfa = FA.createModel();
    sets.forEach(function (set) {
      FA.addState(dfa, set.label);
    });

    const tableRows = [];
    sets.forEach(function (set) {
      const cells = {};
      sigma.forEach(function (symbol) {
        const successor = successorOf(nfa, set.states, symbol);
        const successorSet = setByKey.get(keyOf(successor));
        const label = successorSet
          ? successorSet.label
          : formatStateLabel(successor);
        cells[symbol] = {
          states: successor,
          label: label,
        };
        if (successorSet) {
          FA.addTransition(dfa, set.label, symbol, successorSet.label);
        }
      });
      tableRows.push({
        setId: set.id,
        label: set.label,
        states: set.states.slice(),
        final: set.final,
        trap: set.trap,
        start: set.start,
        discoveredAtStep: set.discoveredAtStep,
        cells: cells,
      });
    });

    const initial = {
      id: startSet.id,
      label: startSet.label,
      treeLabel: startSet.treeLabel,
      states: startSet.states.slice(),
    };

    sets.forEach(function (set) {
      if (set.final) {
        dfa.F.push(set.label);
      }
    });
    dfa.I.push(initial.label);
    dfa.Sigma = sigma.slice();

    const finalReasons = [];
    sets.forEach(function (set) {
      if (!set.final) {
        return;
      }
      const contains = set.states.filter(function (state) {
        return nfa.F.indexOf(state) !== -1;
      });
      finalReasons.push({
        setId: set.id,
        label: set.label,
        states: set.states.slice(),
        contains: contains,
        text:
          set.label +
          " es final porque contiene a " +
          contains.join(", ") +
          ".",
      });
    });

    let trapNote = null;
    if (
      sets.some(function (set) {
        return set.trap;
      })
    ) {
      trapNote =
        "∅ es un estado trampa: todas sus transiciones vuelven a ∅.";
    }

    return {
      ok: true,
      errors: [],
      warnings: warnings,
      nfa: nfa,
      dfa: dfa,
      sigma: sigma,
      initial: initial,
      sets: sets,
      steps: steps,
      tree: {
        nodes: treeNodes,
        edges: treeEdges,
        rootId: rootNode.id,
      },
      table: {
        symbols: sigma,
        rows: tableRows,
      },
      finalReasons: finalReasons,
      trapNote: trapNote,
      incomplete: incomplete,
      maxSets: MAX_SETS,
    };
  }

  return {
    subsetConstruction: subsetConstruction,
    formatTreeLabel: formatTreeLabel,
    formatStateLabel: formatStateLabel,
    MAX_SETS: MAX_SETS,
  };
});
