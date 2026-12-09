/**
 * fsm-graph-model.js
 * -----------------------------------------------------------------------
 * Puente PURO (sin DOM, sin Cytoscape corriendo) entre el modelo de
 * máquinas de fsm-model.js y los "elements" que Cytoscape.js necesita.
 *
 *   - Aceptor y Moore: las transiciones que van del mismo estado al mismo
 *     destino se agrupan en UNA arista con los símbolos "0,1".
 *   - Moore: cada nodo se rotula "q/salida".
 *   - Mealy: una arista por transición, rotulada "entrada/salida".
 *
 * Los nodos "anchor" (triángulo de inicial) y el handle de curvas son
 * detalles de presentación del editor: elementsToModel los ignora.
 *
 * Se expone como módulo UMD: window.FSMGraphModel / require() en Node.
 * -----------------------------------------------------------------------
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./fsm-model.js"));
  } else {
    root.FSMGraphModel = factory(root.FSMModel);
  }
})(typeof self !== "undefined" ? self : this, function (FSMModel) {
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

  function labelFor(tipo, id, salida) {
    if (tipo === "moore") {
      return id + "/" + (salida != null && salida !== "" ? salida : "?");
    }
    return id;
  }

  /** Modelo de fsm-model → { nodes, edges } de Cytoscape. */
  function modelToElements(model) {
    const tipo = model.tipo;
    const finales = model.finales || [];

    const nodes = (model.estados || []).map(function (estado) {
      const data = {
        id: estado.id,
        label: labelFor(tipo, estado.id, estado.salida),
        isInitial: model.inicial === estado.id,
        isFinal: tipo === "aceptor" && finales.indexOf(estado.id) !== -1,
        isAnchor: false,
      };
      if (tipo === "moore") {
        data.salida = estado.salida != null ? estado.salida : "";
      }
      return { group: "nodes", data: data };
    });

    const edges = [];

    if (tipo === "mealy") {
      (model.transiciones || []).forEach(function (transition, index) {
        edges.push({
          group: "edges",
          data: {
            id: "e" + index,
            source: transition.de,
            target: transition.a,
            entrada: transition.entrada,
            salida: transition.salida,
            symbol:
              transition.entrada +
              "/" +
              (transition.salida != null ? transition.salida : "?"),
            isAnchor: false,
          },
        });
      });
      return { nodes: nodes, edges: edges };
    }

    const order = [];
    const groups = new Map();

    (model.transiciones || []).forEach(function (transition) {
      const key = transition.de + "\u0000" + transition.a;
      let group = groups.get(key);
      if (!group) {
        group = { source: transition.de, target: transition.a, symbols: [] };
        groups.set(key, group);
        order.push(group);
      }
      if (group.symbols.indexOf(transition.entrada) === -1) {
        group.symbols.push(transition.entrada);
      }
    });

    order.forEach(function (group, index) {
      const label = group.symbols.join(",");
      edges.push({
        group: "edges",
        data: {
          id: "e" + index,
          source: group.source,
          target: group.target,
          symbols: group.symbols.slice(),
          symbol: label,
          isAnchor: false,
        },
      });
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
   * Reconstruye el modelo de fsm-model a partir de una instancia viva de
   * Cytoscape (o de cualquier objeto con .nodes() y .edges()).
   */
  function elementsToModel(cy, tipo) {
    const model = FSMModel.createModel(tipo);
    const nodes = collectionItems(cy.nodes());
    const edges = collectionItems(cy.edges());

    nodes.forEach(function (node) {
      const data = node.data();
      if (data.isAnchor || data.isHandle) {
        return;
      }
      FSMModel.addState(
        model,
        data.id,
        tipo === "moore" ? data.salida : undefined
      );
      if (data.isInitial && model.inicial == null) {
        model.inicial = data.id;
      }
      if (data.isFinal && tipo === "aceptor") {
        model.finales.push(data.id);
      }
    });

    edges.forEach(function (edge) {
      const data = edge.data();
      if (data.isAnchor || data.isGuide) {
        return;
      }

      if (tipo === "mealy") {
        FSMModel.addTransition(model, {
          de: data.source,
          a: data.target,
          entrada: data.entrada,
          salida: data.salida,
        });
        return;
      }

      const symbols = splitSymbols(
        data.symbols != null ? data.symbols : data.symbol
      );
      symbols.forEach(function (symbol) {
        FSMModel.addTransition(model, {
          de: data.source,
          a: data.target,
          entrada: symbol,
        });
      });
    });

    return model;
  }

  return {
    modelToElements: modelToElements,
    elementsToModel: elementsToModel,
    splitSymbols: splitSymbols,
    labelFor: labelFor,
    anchorIdFor: anchorIdFor,
    ANCHOR_PREFIX: ANCHOR_PREFIX,
  };
});
