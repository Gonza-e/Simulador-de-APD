/**
 * fa-graph-model.js
 * -----------------------------------------------------------------------
 * Puente PURO (sin DOM, sin Cytoscape corriendo) entre:
 *
 *   - el modelo de autómata finito de fa-model.js
 *     ({ Q, Sigma, delta, I, F })
 *   - los "elements" que Cytoscape.js necesita para dibujar el grafo
 *
 * A diferencia del editor del APD, acá las transiciones paralelas entre
 * los mismos dos estados se agrupan en UNA sola arista con los símbolos
 * separados por coma ("0,1"). Las transiciones λ se conservan y se
 * dibujan con la etiqueta λ, tal como pide la presentación del AEF-λ.
 *
 * Los nodos "anchor" (triángulo de estado inicial) y el handle de curvas
 * son detalles de presentación del editor: elementsToModel los ignora.
 *
 * Se expone como módulo UMD: window.FAGraphModel / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fa-model.js"));
  } else {
    root.FAGraphModel = factory(root.FA);
  }
})(typeof self !== "undefined" ? self : this, function (FA) {
  "use strict";

  const ANCHOR_PREFIX = "__anchor__";

  function anchorIdFor(stateId) {
    return ANCHOR_PREFIX + stateId;
  }

  function splitSymbols(value) {
    if (Array.isArray(value)) {
      return value
        .map(function (symbol) {
          return String(symbol).trim();
        })
        .filter(function (symbol) {
          return symbol !== "";
        });
    }
    return String(value == null ? "" : value)
      .split(",")
      .map(function (symbol) {
        return symbol.trim();
      })
      .filter(function (symbol) {
        return symbol !== "";
      });
  }

  function modelSymbols(model) {
    const symbols = (model.Sigma || []).filter(function (symbol) {
      return symbol !== FA.LAMBDA;
    });
    let hasLambda = false;

    model.delta.forEach(function (destinations, transitionKey) {
      const separator = transitionKey.indexOf("\u0000");
      const symbol = transitionKey.slice(separator + 1);
      if (symbol === FA.LAMBDA) {
        hasLambda = true;
      } else if (symbols.indexOf(symbol) === -1) {
        symbols.push(symbol);
      }
    });

    // λ va al final para que los símbolos "normales" conserven su orden.
    if (hasLambda) {
      symbols.push(FA.LAMBDA);
    }
    return symbols;
  }

  /** Modelo de fa-model → { nodes, edges } de Cytoscape. */
  function modelToElements(model) {
    const nodes = model.Q.map(function (state) {
      return {
        group: "nodes",
        data: {
          id: state,
          label: state,
          isInitial: model.I.indexOf(state) !== -1,
          isFinal: model.F.indexOf(state) !== -1,
          isAnchor: false,
        },
      };
    });

    const symbols = modelSymbols(model);
    const order = [];
    const groups = new Map();

    model.Q.forEach(function (state) {
      symbols.forEach(function (symbol) {
        FA.destinations(model, state, symbol).forEach(function (destination) {
          const pairKey = state + "\u0000" + destination;
          let group = groups.get(pairKey);
          if (!group) {
            group = { source: state, target: destination, symbols: [] };
            groups.set(pairKey, group);
            order.push(group);
          }
          if (group.symbols.indexOf(symbol) === -1) {
            group.symbols.push(symbol);
          }
        });
      });
    });

    const edges = order.map(function (group, index) {
      const label = group.symbols.join(",");
      return {
        group: "edges",
        data: {
          id: "e" + index,
          source: group.source,
          target: group.target,
          symbols: group.symbols.slice(),
          symbol: label,
          isLambda: group.symbols.indexOf(FA.LAMBDA) !== -1,
          isAnchor: false,
        },
      };
    });

    return { nodes: nodes, edges: edges };
  }

  function collectionItems(collection) {
    if (!collection) {
      return [];
    }
    if (typeof collection.forEach === "function") {
      const items = [];
      collection.forEach(function (item) {
        items.push(item);
      });
      return items;
    }
    return Array.from(collection);
  }

  /**
   * Reconstruye el modelo de fa-model a partir de una instancia viva de
   * Cytoscape (o de cualquier objeto con .nodes() y .edges()).
   */
  function elementsToModel(cy) {
    const model = FA.createModel();
    const nodes = collectionItems(cy.nodes());
    const edges = collectionItems(cy.edges());

    nodes.forEach(function (node) {
      const data = node.data();
      if (data.isAnchor || data.isHandle) {
        return;
      }
      FA.addState(model, data.id);
      if (data.isInitial && model.I.indexOf(data.id) === -1) {
        model.I.push(data.id);
      }
      if (data.isFinal && model.F.indexOf(data.id) === -1) {
        model.F.push(data.id);
      }
    });

    edges.forEach(function (edge) {
      const data = edge.data();
      if (data.isAnchor || data.isGuide) {
        return;
      }
      const symbols = splitSymbols(
        data.symbols != null ? data.symbols : data.symbol
      );
      symbols.forEach(function (symbol) {
        FA.addTransition(model, data.source, symbol, data.target);
      });
    });

    return model;
  }

  return {
    modelToElements: modelToElements,
    elementsToModel: elementsToModel,
    splitSymbols: splitSymbols,
    anchorIdFor: anchorIdFor,
    ANCHOR_PREFIX: ANCHOR_PREFIX,
  };
});
